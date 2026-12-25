import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    const seedPassword = process.env.SEED_ADMIN_PASSWORD;
    if (!seedPassword || seedPassword.length < 8) {
        throw new Error('Defina SEED_ADMIN_PASSWORD com pelo menos 8 caracteres.');
    }

    const restaurant = await prisma.restaurant.upsert({
        where: { slug: 'cantinhosabores' },
        update: {},
        create: {
            name: 'Cantinho dos Sabores',
            slug: 'cantinhosabores',
            users: {
                create: {
                    name: 'João',
                    username: 'joao123',
                    password: await bcrypt.hash(seedPassword, 12),
                    role: 'ADMIN' // Usando uma role como exemplo, pode ajustar conforme necessário
                }
            }
        }
    });

    console.log('Seed completo:', restaurant);
}

main()
    .then(async () => {
        await prisma.$disconnect()
    })
    .catch(async (e) => {
        console.error(e)
        await prisma.$disconnect()
        process.exit(1)
    })
