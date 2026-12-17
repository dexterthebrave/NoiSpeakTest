import { getStore } from '@valenced/discord/flux'
import { instead } from '@valenced/patcher'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { JsonStorage } from '@valenced/json-storage'
import type { Settings } from './shared'

interface UserLike {
	id: string
	globalName?: string | null
}

interface ProfileLike {
	bio?: string
	pronouns?: string
}

// Stores also have addChangeListener / removeChangeListener
interface UserStoreLike {
	getCurrentUser(): UserLike | undefined
	addChangeListener(listener: () => void): void
	removeChangeListener(listener: () => void): void
}

interface ProfileStoreLike {
	getUserProfile(id: string): ProfileLike | undefined
	addChangeListener(listener: () => void): void
	removeChangeListener(listener: () => void): void
}

let storage: JsonStorage<Settings>
let userStore: UserStoreLike | undefined
let profileStore: ProfileStoreLike | undefined

let originalUser: { globalName?: string | null } | null = null
let originalProfile: ProfileLike | null = null
let avatarPatched = false

const cfg = (override?: Partial<Settings>): Settings => ({
	...DefaultSettings,
	...storage.cache,
	...override,
})

const currentUser = () => userStore?.getCurrentUser()

function applyUser(s: Settings) {
	const me = currentUser()
	if (!me) return

	try {
		originalUser ??= { globalName: me.globalName }
		// Empty means "keep my real name"
		me.globalName = s.displayName.trim() || originalUser.globalName
	} catch (e) {
		console.warn('[NoiProfile] could not change display name:', e)
	}
}

function applyProfile(s: Settings) {
	const me = currentUser()
	if (!me) return

	try {
		const profile = profileStore?.getUserProfile(me.id)
		if (!profile) return

		originalProfile ??= { bio: profile.bio, pronouns: profile.pronouns }
		profile.bio = s.bio
		if (s.pronouns) profile.pronouns = s.pronouns
		else if (originalProfile.pronouns !== undefined)
			profile.pronouns = originalProfile.pronouns
	} catch (e) {
		console.warn('[NoiProfile] could not change profile:', e)
	}
}

function applyAll(override?: Partial<Settings>) {
	const s = cfg(override)
	applyUser(s)
	applyProfile(s)
}

function restore() {
	const me = currentUser()
	if (!me) return

	try {
		if (originalUser) me.globalName = originalUser.globalName
		const profile = profileStore?.getUserProfile(me.id)
		if (profile && originalProfile) {
			profile.bio = originalProfile.bio
			profile.pronouns = originalProfile.pronouns
		}
	} catch (e) {
		console.warn('[NoiProfile] could not restore profile:', e)
	}

	originalUser = null
	originalProfile = null
}

// Avatars come from methods on the user object. Server avatars have /guilds/ in
// their URL, so those are left alone and only the global avatar is replaced.
function patchAvatar(
	me: UserLike,
	cleanup: (...fns: Array<() => unknown>) => void,
) {
	if (avatarPatched) return

	const proto = Object.getPrototypeOf(me)
	let patchedAny = false

	for (const name of ['getAvatarURL', 'getAvatarSource'] as const) {
		if (typeof proto?.[name] !== 'function') continue
		patchedAny = true

		cleanup(
			instead(proto, name, function (this: any, args: any, original: any) {
				const result = Reflect.apply(original, this, args)

				const url = cfg().avatarUrl.trim()
				if (!url || this?.id !== currentUser()?.id) return result

				const current =
					typeof result === 'string' ? result : (result as any)?.uri
				if (typeof current === 'string' && current.includes('/guilds/'))
					return result

				return name === 'getAvatarSource' ? { uri: url } : url
			}),
		)
	}

	avatarPatched = patchedAny
}

export default plugin<{ jsonStorage: Settings }>({
	jsonStorage: {
		load: true,
		default: DefaultSettings,
	},
	start({ cleanup, jsonStorage }) {
		storage = jsonStorage
		avatarPatched = false

		// The current user may not exist yet at startup, so try again on every change
		const onChange = () => {
			const me = currentUser()
			if (me) patchAvatar(me, cleanup)
			applyAll()
		}

		cleanup(
			getStore<UserStoreLike>('UserStore', store => {
				userStore = store as unknown as UserStoreLike
				userStore.addChangeListener(onChange)
				cleanup(() => userStore?.removeChangeListener(onChange))
				onChange()
			}),
			getStore<ProfileStoreLike>('UserProfileStore', store => {
				profileStore = store as unknown as ProfileStoreLike
				profileStore.addChangeListener(onChange)
				cleanup(() => profileStore?.removeChangeListener(onChange))
				onChange()
			}),
			// Setting changes arrive as a patch, so merge it over the cached values
			jsonStorage.subscribe(update => applyAll(update)),
			() => {
				restore()
				avatarPatched = false
			},
		)
	},
	SettingsComponent,
})
