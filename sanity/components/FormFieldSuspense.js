'use client';

// sanity/components/FormFieldSuspense.js
// A small plugin (formFieldSuspense) that wraps every field of every document
// type in a Suspense boundary.
//
// Why: Sanity's built-in comments plugin (always on, it can't be removed from
// the config) registers a field and an input component that are React.lazy.
// Each field suspends while that code loads, and Studio logs "A form component
// at <field> ... suspended without a <Suspense> boundary" for every field.
// Form components chain as middleware: the FIRST plugin in sanity.config.js's
// `plugins` is the outermost (the root config's own form.components and the
// built-in plugins sit inside it), so this must stay first there to catch it.
// The fallback reserves roughly the field's height so the form doesn't jump
// when it loads. Nothing here waits on a saved document, so new documents
// load the same way.

import { Suspense } from 'react';
import { definePlugin } from 'sanity';

const ROW_PX = 24;

// Label + description + input, roughly, per field type.
const reservedHeight = (schemaType) => {
	const base = schemaType?.description ? 24 : 0;
	const type = schemaType?.jsonType;
	if (schemaType?.name === 'text' || schemaType?.type?.name === 'text') {
		return base + 28 + (schemaType?.rows || 3) * ROW_PX;
	}
	if (type === 'object' || type === 'array') return base + 120;
	return base + 72;
};

function FormFieldSuspense(props) {
	return (
		<Suspense fallback={<div aria-hidden='true' style={{ minHeight: reservedHeight(props.schemaType) }} />}>
			{props.renderDefault(props)}
		</Suspense>
	);
}

export const formFieldSuspense = definePlugin({
	name: 'latz/form-field-suspense',
	form: { components: { field: FormFieldSuspense } },
});
