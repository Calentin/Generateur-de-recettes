import {pgTable, uuid, text, timestamp, index} from 'drizzle-orm/pg-core'

// device_id : l'identifiant (cookie) du visiteur propriétaire de la ligne.
// Chaque route filtre dessus : un visiteur ne voit et ne modifie que ses propres données.

export const recipes = pgTable('recipes',{
    id: uuid('id').primaryKey().defaultRandom(),
    deviceId: text('device_id').notNull().default(''),
    title: text('title').notNull(),
    description: text('description').notNull(),
    prepTime: text('prep_time').notNull(),
    ingredients: text('ingredients').notNull(),
    steps: text('steps').notNull(),
    image: text('image').default(''),
    imageStatus: text('image_status').default('idle'),
    createdAt: timestamp('created_at').defaultNow(),
}, (t) => [index('recipes_device_id_idx').on(t.deviceId)])

export const ingredients = pgTable('ingredients', {
    id: uuid('id').primaryKey().defaultRandom(),
    deviceId: text('device_id').notNull().default(''),
    name: text('name').notNull(),
    quantity: text('quantity').notNull(),
    createdAt: timestamp('created_at').defaultNow(),
}, (t) => [index('ingredients_device_id_idx').on(t.deviceId)])

export const chatRequests = pgTable('chat_requests', {
    id: uuid('id').primaryKey().defaultRandom(),
    ip: text('ip').notNull(),
    deviceId: text('device_id').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
})
