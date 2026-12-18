import AppKit
import CoreGraphics
import Foundation
import IOKit.hid

/// Replaces the knob's volume/mute with user-chosen actions.
///
/// The knob reports Consumer usages on the same interface the helper already opens for lighting,
/// so remapping means seizing that interface: macOS stops seeing its input and the helper re-posts it.
/// F10–F12 send the same usages as the knob, so they follow the same mapping. Other media keys pass through.
final class KnobRemapper {
    enum Slot: String { case left, right, press }

    /// HID Consumer usage -> NX_KEYTYPE_* for keys that are passed through unchanged.
    private static let passthrough: [UInt32: Int32] = [
        0xE9: 0, // volume up
        0xEA: 1, // volume down
        0x6F: 2, // brightness up
        0x70: 3, // brightness down
        0xE2: 7, // mute
        0xCD: 16, // play/pause
        0xB5: 17, // next track
        0xB6: 18, // previous track
    ]
    private static let slots: [UInt32: Slot] = [0xEA: .left, 0xE9: .right, 0xE2: .press]

    private var outputs: [Slot: [String: Any]] = [:]
    var isActive: Bool { !outputs.isEmpty }

    /// `bindings` maps "left"/"right"/"press" to an output; nil or empty turns remapping off.
    func configure(_ bindings: [String: Any]?) {
        outputs = [:]
        for (key, value) in bindings ?? [:] {
            if let slot = Slot(rawValue: key), let output = value as? [String: Any] { outputs[slot] = output }
        }
    }

    /// Called for every input value from the seized interface.
    func handle(_ value: IOHIDValue) {
        let element = IOHIDValueGetElement(value)
        guard IOHIDElementGetUsagePage(element) == 0x0C else { return }
        let usage = IOHIDElementGetUsage(element)
        // The keyboard releases media keys with an empty report rather than this usage going to 0,
        // so act on the press alone and send a complete press-and-release.
        guard IOHIDValueGetIntegerValue(value) != 0 else { return }
        if let slot = Self.slots[usage], let output = outputs[slot] {
            perform(output)
        } else if let key = Self.passthrough[usage] {
            postMedia(key, down: true)
            postMedia(key, down: false)
        }
    }

    private func perform(_ output: [String: Any]) {
        switch output["type"] as? String {
        case "media":
            guard let key = output["key"] as? Int else { return }
            postMedia(Int32(key), down: true)
            postMedia(Int32(key), down: false)
        case "keys":
            guard let keyCode = output["keyCode"] as? Int else { return }
            postKey(CGKeyCode(keyCode), flags: flags(output["flags"] as? [String] ?? []))
        case "scroll":
            let lines = Int32(output["lines"] as? Int ?? 0)
            CGEvent(scrollWheelEvent2Source: nil, units: .line, wheelCount: 1, wheel1: lines, wheel2: 0, wheel3: 0)?
                .post(tap: .cghidEventTap)
        case "missionControl":
            NSWorkspace.shared.open(URL(fileURLWithPath: "/System/Applications/Mission Control.app"))
        default:
            break
        }
    }

    private func flags(_ names: [String]) -> CGEventFlags {
        var flags: CGEventFlags = []
        for name in names {
            switch name {
            case "command": flags.insert(.maskCommand)
            case "control": flags.insert(.maskControl)
            case "alt": flags.insert(.maskAlternate)
            case "shift": flags.insert(.maskShift)
            default: break
            }
        }
        return flags
    }

    private func postKey(_ key: CGKeyCode, flags: CGEventFlags) {
        let source = CGEventSource(stateID: .hidSystemState)
        for down in [true, false] {
            let event = CGEvent(keyboardEventSource: source, virtualKey: key, keyDown: down)
            event?.flags = flags
            event?.post(tap: .cghidEventTap)
        }
    }

    /// Media keys are "system defined" events (subtype 8) carrying NX_KEYTYPE_* in data1.
    private func postMedia(_ key: Int32, down: Bool) {
        let state = down ? 0xA : 0xB
        let event = NSEvent.otherEvent(
            with: .systemDefined,
            location: .zero,
            modifierFlags: NSEvent.ModifierFlags(rawValue: UInt(state << 8)),
            timestamp: 0,
            windowNumber: 0,
            context: nil,
            subtype: 8,
            data1: Int((key << 16) | Int32(state << 8)),
            data2: -1
        )
        event?.cgEvent?.post(tap: .cghidEventTap)
    }
}
