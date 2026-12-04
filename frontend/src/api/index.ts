import { JavaApi } from './javaApi';
import type { Api } from './types';

/** The app-wide API client, talking to the Spring Boot backend. */
export const api: Api = new JavaApi();
export type { Api } from './types';
