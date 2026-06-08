import type { Generated } from 'kysely'

export interface Database {
	pets: {
		id: Generated<number>
		name: string
		species: string
		birth_date: string
	}
}
