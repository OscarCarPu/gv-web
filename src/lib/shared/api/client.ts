import * as z from 'zod';
import { browser } from '$app/environment';
import { env } from '$lib/config/env';
import { getDeviceId } from '$lib/shared/utils/deviceId';

/** A failed API call. `code` is the API's machine-readable reason, when it sends one. */
export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly code?: string
	) {
		super(message);
		this.name = 'ApiError';
	}
}

/** The backend is running on the backup server and this feature needs the home LAN. */
export function isUnavailableOnFailover(e: unknown): boolean {
	return e instanceof ApiError && e.code === 'unavailable_on_failover';
}

/** The backend is restoring data after a failover and refuses everything but the report screen. */
export function isMergePending(e: unknown): boolean {
	return e instanceof ApiError && e.code === 'merge_pending';
}

let clientToken: string | undefined;

const mutationListeners = new Set<() => void>();

/**
 * Run `listener` whenever `fetchAPI` sends a non-GET request (once when it goes out, once when it
 * settles). Client-side caches use it to drop anything a write may have changed. Returns an
 * unsubscribe function.
 */
export function onMutation(listener: () => void): () => void {
	mutationListeners.add(listener);
	return () => mutationListeners.delete(listener);
}

function notifyMutation() {
	for (const l of mutationListeners) l();
}

export function setClientToken(token: string | undefined) {
	clientToken = token;
}

export function apiUrl(path: string): string {
	return `${browser ? env.API_URL : env.SERVER_API_URL}${path}`;
}

export function authHeaders(): Record<string, string> {
	return clientToken ? { Authorization: `Bearer ${clientToken}` } : {};
}

export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
	return fetch(apiUrl(path), {
		...init,
		headers: { ...authHeaders(), ...(init.headers as Record<string, string>) },
	});
}

export async function fetchAPI<T>(
	endpoint: string,
	schema: z.ZodType<T>,
	options?: RequestInit & { token?: string }
): Promise<T> {
	const baseUrl = browser ? env.API_URL : env.SERVER_API_URL;
	const token = options?.token || (browser ? clientToken : undefined);
	const headers: Record<string, string> = {
		'Content-Type': 'application/json',
		...(options?.headers as Record<string, string>),
	};
	if (token) {
		headers['Authorization'] = `Bearer ${token}`;
	}
	if (browser) {
		const deviceId = getDeviceId();
		if (deviceId) headers['X-Device-ID'] = deviceId;
	}

	const isMutation = (options?.method ?? 'GET').toUpperCase() !== 'GET';
	if (isMutation) notifyMutation();
	let response: Response;
	try {
		response = await fetch(`${baseUrl}${endpoint}`, {
			...options,
			headers,
		});
	} finally {
		if (isMutation) notifyMutation();
	}

	if (!response.ok) {
		const errorData = await response.json().catch(() => ({}));
		const message = errorData.error || `API Error: ${response.status} ${response.statusText}`;
		if (browser && errorData.code === 'merge_pending' && !location.pathname.startsWith('/report')) {
			location.assign('/report');
		}
		throw new ApiError(message, response.status, errorData.code);
	}

	if (response.status === 204 || schema instanceof z.ZodVoid) {
		return undefined as T;
	}

	const data = await response.json();
	return schema.parse(data);
}
