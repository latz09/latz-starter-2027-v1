'use client';

// sanity/components/JourneyLine.js
// Read-only Studio input for a lead's `journey` (decision 0018): the pages the
// person viewed in that visit before sending the form, as one line:
//   /  →  /services  →  /about  →  /contact

const style = {
	margin: 0,
	padding: '0.75rem',
	borderRadius: 4,
	border: '1px solid var(--card-border-color, #ddd)',
	fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
	fontSize: 13,
	lineHeight: 1.8,
	wordBreak: 'break-word',
};

const JourneyLine = ({ value }) => {
	const steps = Array.isArray(value) ? value.filter((step) => step?.path) : [];
	if (steps.length === 0) {
		return <p style={{ ...style, opacity: 0.6 }}>No pages recorded for this visit.</p>;
	}
	const first = steps[0]?.at ? new Date(steps[0].at) : null;
	const last = steps.at(-1)?.at ? new Date(steps.at(-1).at) : null;
	const minutes = first && last ? Math.round((last - first) / 60000) : null;

	return (
		<div>
			<p style={style}>{steps.map((step) => step.path).join('  →  ')}</p>
			<p style={{ margin: '0.5rem 0 0', fontSize: 12, opacity: 0.6 }}>
				{steps.length} {steps.length === 1 ? 'page' : 'pages'}
				{minutes !== null && minutes > 0 ? `, about ${minutes} min from first page to last` : ''}
			</p>
		</div>
	);
};

export default JourneyLine;
