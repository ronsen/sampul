import { json } from '@sveltejs/kit';
import { SafeFetchError, type SafeFetchErrorCode } from './net-safety';

const STATUS: Record<SafeFetchErrorCode, number> = {
	invalid_url: 400,
	blocked: 400,
	timeout: 504,
	unreachable: 502,
	bad_status: 502,
	unsupported_type: 422,
	too_large: 413,
	too_many_redirects: 502
};

export function errorResponse(err: unknown): Response {
	if (err instanceof SafeFetchError) {
		return json({ error: err.message, code: err.code }, { status: STATUS[err.code] });
	}
	console.error(err);
	return json({ error: 'Something went wrong while reading that page. Try again.' }, { status: 500 });
}
