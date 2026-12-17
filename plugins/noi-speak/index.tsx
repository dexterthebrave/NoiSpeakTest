import { ToastActionCreators } from '@valenced/discord/actions'
import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { JsonStorage } from '@valenced/json-storage'
import type { Settings } from './shared'

interface MessageActions {
	sendMessage(
		channelId: string,
		message: { content?: string },
		clearDraft: boolean,
		options?: unknown,
	): unknown
	receiveMessage: unknown
}

let storage: JsonStorage<Settings>

const cfg = (): Settings => ({ ...DefaultSettings, ...storage.cache })

const SILENT_ACTIONS = [
	'...',
	'*says nothing*',
	'*looks away*',
	'*fidgets with sleeve*',
	'*small nod*',
	'*shakes head slightly*',
	'*shrinks back*',
	'*opens mouth, then closes it*',
	'*stares at the floor*',
	'*hides face*',
]

// Matches *action* but not **bold** or ***bold italic***
const ACTION_RE = /(?<!\*)\*(?!\*)[^*\n]+?(?<!\*)\*(?!\*)/g

const chance = (pct: number) => Math.random() * 100 < pct
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

// ---- cooldown ----
let nextAllowedAt = 0
let lastToastAt = 0

function rollCooldownMs(): number {
	const s = cfg()
	let min = Math.max(0, Number(s.cooldownMin) || 0)
	let max = Math.max(0, Number(s.cooldownMax) || 0)
	if (min > max) [min, max] = [max, min]
	return (min + Math.random() * (max - min)) * 1000
}

const remainingSeconds = () =>
	Math.max(0, Math.ceil((nextAllowedAt - Date.now()) / 1000))

// One toast per second max, and never let a toast failure unblock the message
function showWaitToast(seconds: number) {
	const now = Date.now()
	if (now - lastToastAt < 1000) return
	lastToastAt = now

	try {
		ToastActionCreators.open('VALENCED_NOI_SPEAK_WAIT', {
			text: `Noi: ...not yet (${seconds}s)`,
		})
	} catch (e) {
		console.error('[NoiSpeak] toast failed:', e)
	}
}

// ---- speech ----
function tremble(text: string): string {
	const { maxWords, stutterChance } = cfg()

	let words = text
		.toLowerCase()
		.replace(/[!]+/g, '')
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, Math.max(1, maxWords))

	words = words.map((w, i) => {
		if (w.length > 2 && /^[a-z]/.test(w) && chance(stutterChance)) {
			w = `${w[0]}-${w}`
		}
		if (i > 0 && chance(35)) w = `...${w}`
		return w
	})

	let out = words.join(' ')

	if (chance(40)) out = `...${pick(['um', 'u-um', 'ah', 'er'])}... ${out}`

	out = out.replace(/[.,?!]+$/, '') + pick(['...', '...', '..?', '-'])

	return out
}

function speak(text: string): string {
	const spoken = tremble(text)
	return cfg().quietText ? `-# ${spoken}` : spoken
}

function noiify(content: string): string {
	const { speakChance, keepActions } = cfg()
	const rollsToSpeak = chance(speakChance)

	if (keepActions) {
		const actions = content.match(ACTION_RE) ?? []

		if (actions.length > 0) {
			const dialogue = content
				.replace(ACTION_RE, ' ')
				.replace(/\s+/g, ' ')
				.trim()
			const actionLine = actions.join(' ')

			if (!dialogue) return content

			return rollsToSpeak ? `${actionLine}\n${speak(dialogue)}` : actionLine
		}
	}

	return rollsToSpeak ? speak(content) : pick(SILENT_ACTIONS)
}

export default plugin<{ jsonStorage: Settings }>({
	jsonStorage: {
		load: true,
		default: DefaultSettings,
	},
	start({ cleanup, jsonStorage }) {
		storage = jsonStorage
		nextAllowedAt = 0
		lastToastAt = 0

		cleanup(
			getModules(
				withProps<MessageActions>('sendMessage', 'receiveMessage'),
				messages => {
					cleanup(
						instead(messages, 'sendMessage', function (args, original) {
							const message = args[1]
							const content = message?.content?.trim()

							if (!content) return Reflect.apply(original, this, args)
							if (content.startsWith('/') || content.includes('```'))
								return Reflect.apply(original, this, args)

							const { cooldownEnabled } = cfg()

							// Blocked: cancel before any speak roll happens
							if (cooldownEnabled) {
								const wait = remainingSeconds()
								if (wait > 0) {
									showWaitToast(wait)
									// Callers chain on the result, so hand back a promise
									// shaped like a failed response instead of undefined
									return Promise.resolve({ ok: false, status: 0, body: null })
								}
							}

							// Copy instead of mutating, in case Discord froze the object
							args[1] = { ...message, content: noiify(content) }

							if (cooldownEnabled) {
								nextAllowedAt = Date.now() + rollCooldownMs()
							}

							return Reflect.apply(original, this, args)
						}),
					)
				},
			),
		)
	},
	SettingsComponent,
})
