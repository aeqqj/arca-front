export interface LoginRequest {
	email: string;
	password: string;
}

export interface RegisterRequest {
	first_name: string;
	last_name: string;
	email: string;
	password: string;
}

export interface RegisterResponse {
	message: string;
	email: string;
}

export interface AuthResponse {
	access_token: string;
	refresh_token: string;
	token_type: string;
	email: string;
}

export interface RefreshTokenRequest {
	refresh_token: string;
}
