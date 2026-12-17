export interface Settings {
	displayName: string
	username: string
	bio: string
	pronouns: string
	avatarUrl: string
}

export const DefaultSettings: Settings = {
	displayName: 'Noi',
	username: 'noi',
	bio: '...',
	pronouns: '',
	avatarUrl: '',
}
