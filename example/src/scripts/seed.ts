import { openDb } from './_db'

const db = await openDb()

await db
	.insertInto('pets')
	.values([
		{ name: 'Rex', species: 'dog', birth_date: '2022-04-15' },
		{ name: 'Whiskers', species: 'cat', birth_date: '2021-11-02' },
		{ name: 'Polly', species: 'parrot', birth_date: '2020-07-19' },
	])
	.execute()

console.log('Seeded 3 pets.')
