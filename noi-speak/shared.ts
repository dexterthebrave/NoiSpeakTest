export interface Settings {
	speakChance: number
	maxWords: number
	stutterChance: number
	quietText: boolean
	keepActions: boolean
	cooldownEnabled: boolean
	cooldownMin: number
	cooldownMax: number
}

export const DefaultSettings: Settings = {
	speakChance: 10,
	maxWords: 6,
	stutterChance: 30,
	quietText: true,
	keepActions: true,
	cooldownEnabled: true,
	cooldownMin: 3,
	cooldownMax: 15,
}
