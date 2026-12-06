import { PrismaClient } from '@prisma/client';

// One shared client. It connects lazily, so importing this file
// does not require a database (keeps unit tests simple).
export const prisma = new PrismaClient();
