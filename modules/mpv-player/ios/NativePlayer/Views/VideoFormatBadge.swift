import SwiftUI

/// The picture's format beside the title, "DV P8 · 4K": outlined and dimmed, so it reads as a
/// detail, not a control. Shared by the phone and TV chromes, which pass their own size.
struct VideoFormatBadge: View {
	let label: String
	let fontSize: CGFloat

	var body: some View {
		Text(label)
			.font(.system(size: fontSize, weight: .semibold).monospacedDigit())
			.foregroundStyle(.white.opacity(0.75))
			.lineLimit(1)
			.fixedSize()
			.padding(.horizontal, fontSize * 0.5)
			.padding(.vertical, fontSize * 0.15)
			.overlay(
				RoundedRectangle(cornerRadius: fontSize * 0.35, style: .continuous)
					.stroke(.white.opacity(0.4), lineWidth: 1)
			)
			.accessibilityLabel(label)
	}
}
