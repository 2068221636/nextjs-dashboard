import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { authConfig } from './auth.config';
import { z } from 'zod';
import type { User } from '@/app/lib/definitions';
import bcrypt from 'bcrypt';

import mysql from 'mysql2/promise';
const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || 'localhost',
    port: parseInt(process.env.MYSQL_PORT || '3306', 10),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || 'keem=caos27G',
    database: process.env.MYSQL_DATABASE || 'nextjs_dev',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});

async function getUser(email: string): Promise<User | undefined> {
    try {

        const [rows] = await pool.execute(`
  SELECT * FROM users WHERE email=?
`, [email]);  // 使用参数化查询，?占位符

        const data = rows as User[];


        return data[0];
    } catch (error) {
        console.error('Failed to fetch user:', error);
        throw new Error('Failed to fetch user.');
    }
}

export const { auth, signIn, signOut } = NextAuth({
    ...authConfig,
    providers: [
        Credentials({
            async authorize(credentials) {
                const parsedCredentials = z
                    .object({ email: z.string().email(), password: z.string().min(6) })
                    .safeParse(credentials);

                if (parsedCredentials.success) {
                    const { email, password } = parsedCredentials.data;
                    const user = await getUser(email);
                    if (!user) return null;
                    const passwordsMatch = await bcrypt.compare(password, user.password);

                    if (passwordsMatch) return user;
                }


                return null;
            },
        }),
    ],
});