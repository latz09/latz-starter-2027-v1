// sanity/leads.js
// Studio rules for leads (contactForm), wired in sanity.config.js. Starter
// code: /schema regenerates structure.js, never this file.
//
// Leads are created only by pages/api/submitContactForm.js, with a path ID
// (`leads.<uuid>`). In a public dataset a path document needs a token to read,
// so leads stay out of the public API. Studio can only create root IDs, which
// anyone could read, so it gets no "Create" and no "Duplicate" for leads.
// Editing, publishing and deleting a lead still work.

const LEAD_TYPE = 'contactForm';

// schema.templates: no "Create" for leads anywhere (global + button and the
// Form Submissions list).
export const leadTemplates = (prev) => prev.filter((template) => template.schemaType !== LEAD_TYPE);

// document.actions: no "Duplicate" on a lead.
export const leadActions = (prev, { schemaType }) =>
	schemaType === LEAD_TYPE ? prev.filter((action) => (action.action || action) !== 'duplicate') : prev;
