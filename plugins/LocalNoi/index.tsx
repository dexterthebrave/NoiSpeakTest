import { getStore } from '@valenced/discord/flux'
import { instead } from '@valenced/patcher'
import SettingsComponent from './settings'
import { DefaultSettings } from './shared'
import type { JsonStorage } from '@valenced/json-storage'
import type { Settings } from './shared'

interface UserLike {
	id: string
	globalName?: string | null
	username?: string
}

interface Names {
	displayName: string
	username: string
}

interface ProfileLike {
	bio?: string
	pronouns?: string
}

// Stores also have addChangeListener / removeChangeListener
interface UserStoreLike {
	getCurrentUser(): UserLike | undefined
	getUser(id: string): UserLike | undefined
	emitChange?(): void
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

// Every user object we renamed, with its original name, so all of them get restored
const renamed = new Map<
	UserLike,
	{ globalName?: string | null; username?: string }
>()
let myId: string | undefined
let originalProfile: ProfileLike | null = null
let avatarPatched = false

const cfg = (override?: Partial<Settings>): Settings => ({
	...DefaultSettings,
	...storage.cache,
	...override,
})

const currentUser = () => userStore?.getCurrentUser()

// Returns true if anything actually changed
function renameUser(user: UserLike | undefined, names: Names): boolean {
	if (!user) return false

	let changed = false
	try {
		if (!renamed.has(user))
			renamed.set(user, { globalName: user.globalName, username: user.username })

		if (names.displayName && user.globalName !== names.displayName) {
			user.globalName = names.displayName
			changed = true
		}
		if (names.username && user.username !== names.username) {
			user.username = names.username
			changed = true
		}
	} catch (e) {
		console.warn('[NoiProfile] could not change name:', e)
	}
	return changed
}

const namesFrom = (s: Settings): Names => ({
	displayName: s.displayName.trim(),
	username: s.username.trim(),
})

function applyUser(s: Settings) {
	const me = currentUser()
	if (!me) return

	myId = me.id
	const names = namesFrom(s)

	// Discord can hold more than one object for you, so rename both lookups
	const changed = [
		renameUser(me, names),
		renameUser(userStore?.getUser(me.id), names),
	].some(Boolean)

	// Mutating doesn't notify anything, so ask screens to re-read the name.
	// Deferred, and only when something changed, so it can't loop.
	if (changed) setTimeout(() => userStore?.emitChange?.(), 0)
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
	try {
		for (const [user, original] of renamed) {
			user.globalName = original.globalName
			if (original.username !== undefined) user.username = original.username
		}
	} catch (e) {
		console.warn('[NoiProfile] could not restore display name:', e)
	}
	renamed.clear()

	const me = currentUser()
	try {
		const profile = me && profileStore?.getUserProfile(me.id)
		if (profile && originalProfile) {
			profile.bio = originalProfile.bio
			profile.pronouns = originalProfile.pronouns
		}
	} catch (e) {
		console.warn('[NoiProfile] could not restore profile:', e)
	}

	originalProfile = null
	setTimeout(() => userStore?.emitChange?.(), 0)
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

				// Anything that looks you up later gets the Noi name as well
				for (const method of ['getCurrentUser', 'getUser'] as const) {
					cleanup(
						instead(userStore, method, function (this: any, args: any, original: any) {
							const user = Reflect.apply(original, this, args) as
								| UserLike
								| undefined
							if (user && user.id === myId) renameUser(user, namesFrom(cfg()))
							return user
						}),
					)
				}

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
