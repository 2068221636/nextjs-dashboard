// app/seed/route.ts

import bcrypt from 'bcrypt';
import { invoices, customers, revenue, users } from '../lib/placeholder-data';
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

async function seedUsers() {
  // PostgreSQL 特有的 uuid-ossp 扩展在 MySQL 中不需要
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id CHAR(36) DEFAULT (UUID()) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
       email VARCHAR(255) NOT NULL UNIQUE,
      password TEXT NOT NULL
    );
  `);

  const insertedUsers = await Promise.all(
    users.map(async (user) => {
      const hashedPassword = await bcrypt.hash(user.password, 10);
      return pool.execute(`
        INSERT IGNORE INTO users (id, name, email, password)
        VALUES (?, ?, ?, ?)
      `, [user.id, user.name, user.email, hashedPassword]);
    }),
  );

  return insertedUsers;
}

async function seedInvoices() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS invoices (
      id CHAR(36) DEFAULT (UUID()) PRIMARY KEY,
      customer_id CHAR(36) NOT NULL,
      amount INT NOT NULL,
      status VARCHAR(255) NOT NULL,
      date DATE NOT NULL
    );
  `);

  const insertedInvoices = await Promise.all(
    invoices.map((invoice) =>
      pool.execute(`
        INSERT IGNORE INTO invoices (customer_id, amount, status, date)
        VALUES (?, ?, ?, ?)
      `, [invoice.customer_id, invoice.amount, invoice.status, invoice.date])
    ),
  );

  return insertedInvoices;
}

async function seedCustomers() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS customers (
      id CHAR(36) DEFAULT (UUID()) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      image_url VARCHAR(255) NOT NULL
    );
  `);

  const insertedCustomers = await Promise.all(
    customers.map((customer) =>
      pool.execute(`
        INSERT IGNORE INTO customers (id, name, email, image_url)
        VALUES (?, ?, ?, ?)
      `, [customer.id, customer.name, customer.email, customer.image_url])
    ),
  );

  return insertedCustomers;
}

async function seedRevenue() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS revenue (
      month VARCHAR(4) NOT NULL UNIQUE,
      revenue INT NOT NULL
    );
  `);

  const insertedRevenue = await Promise.all(
    revenue.map((rev) =>
      pool.execute(`
        INSERT IGNORE INTO revenue (month, revenue)
        VALUES (?, ?)
      `, [rev.month, rev.revenue])
    ),
  );

  return insertedRevenue;
}

export async function GET() {
  try {

    await seedUsers();
    await seedCustomers();
    await seedInvoices();
    await seedRevenue();

    return Response.json({ message: 'Database seeded successfully' });
  } catch (error) {
    console.error('Error seeding database:', error);
    return Response.json({ error: 'Failed to seed database' }, { status: 500 });
  }
}