import { openDb } from './_db'

const db = await openDb()

const pets = await db.selectFrom('pets').selectAll().orderBy('id').execute()
console.table(pets)
