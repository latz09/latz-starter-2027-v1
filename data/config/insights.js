// data/config/insights.js
// Client Insights settings that vary per client (decision 0018).

export const insightsConfig = {
	// Referring sites that are NOT a new source: a visitor who comes back from
	// one of these (a booking or payment page that sends them back to the
	// site) keeps their session and their last touch. Add your booking or
	// payment provider's domain here (e.g. 'square.site', 'checkout.stripe.com').
	// A domain also covers its subdomains. The site's own hostnames, this
	// project's *.vercel.app URLs and localhost are always ignored, no need to
	// list them.
	ignoredReferrers: ['calendly.com'],
};
