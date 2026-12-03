// pages/api/formToken.js
// GET: a fresh signed timer token for the contact form (decision 0017).
// components/forms/SubmitContactForm.js fetches it on mount and after every
// submit; submitContactForm.js rejects a token under 2 seconds or over 2 hours old.
// `token` is null when FORM_TOKEN_SECRET isn't set (the timer check is skipped).

import { createToken } from '@/utils/spam/formGuard';

export default function handler(req, res) {
	if (req.method !== 'GET') {
		res.setHeader('Allow', ['GET']);
		res.status(405).end(`Method ${req.method} Not Allowed`);
		return;
	}
	res.setHeader('Cache-Control', 'no-store');
	return res.status(200).json({ token: createToken() });
}
