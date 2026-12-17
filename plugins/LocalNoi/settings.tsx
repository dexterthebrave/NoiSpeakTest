import Page from '@valenced/components/Page'
import { Design } from '@valenced/discord/design'
import { ScrollView } from 'react-native'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@valenced/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { Stack, TextInput } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

export default function SettingsComponent({
	api: { jsonStorage: storage },
}: Props) {
	const s = { ...DefaultSettings, ...storage.use() }

	return (
		<ScrollView keyboardShouldPersistTaps="handled">
			<Page>
				<Stack>
					<TextInput
						label="Display name"
						placeholder="Leave empty to keep yours"
						defaultValue={s.displayName}
						onChange={(displayName: string) => storage.set({ displayName })}
					/>
					<TextInput
						label="Username"
						placeholder="Leave empty to keep yours"
						defaultValue={s.username}
						autoCapitalize="none"
						autoCorrect={false}
						onChange={(username: string) => storage.set({ username })}
					/>
					<TextInput
						label="Bio"
						placeholder="..."
						defaultValue={s.bio}
						onChange={(bio: string) => storage.set({ bio })}
					/>
					<TextInput
						label="Pronouns"
						placeholder="Leave empty to keep yours"
						defaultValue={s.pronouns}
						onChange={(pronouns: string) => storage.set({ pronouns })}
					/>
					<TextInput
						label="Avatar URL"
						placeholder="https://… (leave empty to keep yours)"
						defaultValue={s.avatarUrl}
						autoCapitalize="none"
						autoCorrect={false}
						onChange={(avatarUrl: string) => storage.set({ avatarUrl })}
					/>
				</Stack>
			</Page>
		</ScrollView>
	)
}
