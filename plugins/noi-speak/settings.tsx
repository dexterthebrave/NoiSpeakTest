import Page from '@valenced/components/Page'
import { Design } from '@valenced/discord/design'
import { useState } from 'react'
import { ScrollView } from 'react-native'
import { DefaultSettings } from './shared'
import type { PluginSettingsComponent } from '@valenced/plugins/types'
import type { ComponentProps } from 'react'
import type { Settings } from './shared'

const { Stack, TableRowGroup, TableSwitchRow, TextInput } = Design

type Props = ComponentProps<PluginSettingsComponent<{ jsonStorage: Settings }>>

type NumberKey = 'speakChance' | 'maxWords' | 'stutterChance' | 'cooldownMin' | 'cooldownMax'

function NumberField({
	storage,
	k,
	label,
	min,
	max,
}: {
	storage: Props['api']['jsonStorage']
	k: NumberKey
	label: string
	min: number
	max: number
}) {
	const [error, setError] = useState('')
	const current = storage.cache?.[k] ?? DefaultSettings[k]

	return (
		<TextInput
			label={label}
			placeholder={String(DefaultSettings[k])}
			defaultValue={String(current)}
			keyboardType="numeric"
			status={error ? 'error' : 'default'}
			errorMessage={error || undefined}
			onChange={(value: string) => {
				const n = Number(value)
				if (value.trim() === '' || Number.isNaN(n) || n < min || n > max) {
					setError(`Enter a number between ${min} and ${max}`)
					return
				}
				setError('')
				storage.set({ [k]: n })
			}}
		/>
	)
}

export default function SettingsComponent({
	api: { jsonStorage: storage },
}: Props) {
	const s = { ...DefaultSettings, ...storage.use() }

	return (
		<ScrollView keyboardShouldPersistTaps="handled">
			<Page>
				<Stack spacing={24}>
					<Stack>
						<NumberField
							storage={storage}
							k="speakChance"
							label="Speak chance (%)"
							min={0}
							max={100}
						/>
						<NumberField
							storage={storage}
							k="maxWords"
							label="Max words when speaking"
							min={1}
							max={100}
						/>
						<NumberField
							storage={storage}
							k="stutterChance"
							label="Stutter chance per word (%)"
							min={0}
							max={100}
						/>
					</Stack>

					<TableRowGroup title="Style">
						<TableSwitchRow
							label="Quiet text"
							subLabel="Use small subtext (-#) so his voice looks quiet."
							value={s.quietText}
							onValueChange={(quietText: boolean) => storage.set({ quietText })}
						/>
						<TableSwitchRow
							label="Keep actions"
							subLabel="Let *roleplay actions* through untouched."
							value={s.keepActions}
							onValueChange={(keepActions: boolean) =>
								storage.set({ keepActions })
							}
						/>
					</TableRowGroup>

					<TableRowGroup title="Cooldown">
						<TableSwitchRow
							label="Force a random wait"
							subLabel="Block messages sent too soon after the last one."
							value={s.cooldownEnabled}
							onValueChange={(cooldownEnabled: boolean) =>
								storage.set({ cooldownEnabled })
							}
						/>
					</TableRowGroup>
					<Stack>
						<NumberField
							storage={storage}
							k="cooldownMin"
							label="Minimum wait (seconds)"
							min={0}
							max={3600}
						/>
						<NumberField
							storage={storage}
							k="cooldownMax"
							label="Maximum wait (seconds)"
							min={0}
							max={3600}
						/>
					</Stack>
				</Stack>
			</Page>
		</ScrollView>
	)
}
