
import {
  CustomerField,
  CustomersTableType,
  InvoiceForm,
  InvoicesTable,
  LatestInvoiceRaw,
  Revenue,
} from './definitions';
import { formatCurrency } from './utils';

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
export async function fetchRevenue() {
  try {
    // Artificially delay a response for demo purposes.
    // Don't do this in production :)

    console.log('Fetching revenue data...');
    await new Promise((resolve) => setTimeout(resolve, 3000));

    const [rows] = await pool.execute('SELECT * FROM revenue');
    const data = rows as Revenue[];

    console.log('Data fetch completed after 3 seconds.');

    return data;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch revenue data.');
  }
}

export async function fetchLatestInvoices() {
  try {

    const [rows] = await pool.execute(`
      SELECT invoices.amount, customers.name, customers.image_url, customers.email, invoices.id
      FROM invoices
      JOIN customers ON invoices.customer_id = customers.id
      ORDER BY invoices.date DESC
      LIMIT 5`);
    const data = rows as LatestInvoiceRaw[];

    const latestInvoices = data.map((invoice) => ({
      ...invoice,
      amount: formatCurrency(invoice.amount),
    }));
    return latestInvoices;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch the latest invoices.');
  }
}

// 定义查询返回的类型
interface CountResult {
  count: number;
}

interface StatusResult {
  paid: number | null;
  pending: number | null;
}

export async function fetchCardData() {
  try {
    // ✅ 使用 mysql.RowDataPacket[] 作为类型
    const [invoiceRows] = await pool.query<mysql.RowDataPacket[]>(`
      SELECT COUNT(*) AS count FROM invoices
    `);

    const [customerRows] = await pool.query<mysql.RowDataPacket[]>(`
      SELECT COUNT(*) AS count FROM customers
    `);

    const [statusRows] = await pool.query<mysql.RowDataPacket[]>(`
      SELECT 
        SUM(IF(status = 'paid', amount, 0)) AS paid,
        SUM(IF(status = 'pending', amount, 0)) AS pending
      FROM invoices
    `);

    // 取值时断言一下类型
    const numberOfInvoices = Number((invoiceRows[0] as any)?.count ?? 0);
    const numberOfCustomers = Number((customerRows[0] as any)?.count ?? 0);
    const totalPaidInvoices = formatCurrency((statusRows[0] as any)?.paid ?? 0);
    const totalPendingInvoices = formatCurrency((statusRows[0] as any)?.pending ?? 0);

    return {
      numberOfCustomers,
      numberOfInvoices,
      totalPaidInvoices,
      totalPendingInvoices,
    };
  } catch (error) {
    console.error('❌ 数据库错误:', error);
    throw new Error('获取卡片数据失败');
  }
}

const ITEMS_PER_PAGE = 6;
export async function fetchFilteredInvoices(
  query: string,
  currentPage: number,
) {
  const offset = (currentPage - 1) * ITEMS_PER_PAGE;
  const searchPattern = `%${query}%`;

  try {
    const [rows] = await pool.query(`
      SELECT
        invoices.id,
        invoices.amount,
        invoices.date,
        invoices.status,
        customers.name,
        customers.email,
        customers.image_url
      FROM invoices
      JOIN customers ON invoices.customer_id = customers.id
      WHERE
        customers.name LIKE ? OR
        customers.email LIKE ? OR
        CAST(invoices.amount AS CHAR) LIKE ? OR
        CAST(invoices.date AS CHAR) LIKE ? OR
        invoices.status LIKE ?
      ORDER BY invoices.date DESC
      LIMIT ? OFFSET ?
    `, [
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern,
      searchPattern,
      ITEMS_PER_PAGE,
      offset
    ]);

    const invoices = rows as InvoicesTable[];
    return invoices;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch invoices.');
  }
}
export async function fetchInvoicesPages(query: string) {
  try {
    const searchTerm = `%${query}%`;

    // 2. 执行查询
    const [rows] = await pool.query(`
  SELECT COUNT(*) AS count
  FROM invoices
  JOIN customers ON invoices.customer_id = customers.id
  WHERE
    customers.name LIKE ? OR
    customers.email LIKE ? OR
    CAST(invoices.amount AS CHAR) LIKE ? OR
    CAST(invoices.date AS CHAR) LIKE ? OR
    invoices.status LIKE ?
`, [
      searchTerm,
      searchTerm,
      searchTerm,
      searchTerm,
      searchTerm
    ]);

    // 3. 获取总数
    const totalCount = Number((rows as any)[0]?.count ?? 0);

    const totalPages = Math.ceil(totalCount) / ITEMS_PER_PAGE;
    return totalPages;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch total number of invoices.');
  }
}

export async function fetchInvoiceById(id: string) {
  try {

    const [rows] = await pool.execute(`
    SELECT
        invoices.id,
        invoices.customer_id,
        invoices.amount,
        invoices.status
    FROM invoices
    WHERE invoices.id = ?
`, [id]);  // 使用参数化查询，?占位符

    const data = rows as InvoiceForm[];
    const invoice = data.map((invoice) => ({
      ...invoice,
      // Convert amount from cents to dollars
      amount: invoice.amount / 100,
    }));

    return invoice[0];
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch invoice.');
  }
}

export async function fetchCustomers() {
  try {

    const [rows] = await pool.execute(`
      SELECT
        id,
        name
      FROM customers
      ORDER BY name ASC
    ` );
    const customers = rows as CustomerField[];
    return customers;
  } catch (err) {
    console.error('Database Error:', err);
    throw new Error('Failed to fetch all customers.');
  }
}

export async function fetchFilteredCustomers(query: string) {
  try {
    const [rows] = await pool.execute(`
		SELECT
		  customers.id,
		  customers.name,
		  customers.email,
		  customers.image_url,
		  COUNT(invoices.id) AS total_invoices,
		  SUM(CASE WHEN invoices.status = 'pending' THEN invoices.amount ELSE 0 END) AS total_pending,
		  SUM(CASE WHEN invoices.status = 'paid' THEN invoices.amount ELSE 0 END) AS total_paid
		FROM customers
		LEFT JOIN invoices ON customers.id = invoices.customer_id
		WHERE
		  customers.name ILIKE ${`%${query}%`} OR
        customers.email ILIKE ${`%${query}%`}
		GROUP BY customers.id, customers.name, customers.email, customers.image_url
		ORDER BY customers.name ASC
	  `);
    const data = rows as CustomersTableType[];
    const customers = data.map((customer) => ({
      ...customer,
      total_pending: formatCurrency(customer.total_pending),
      total_paid: formatCurrency(customer.total_paid),
    }));

    return customers;
  } catch (err) {
    console.error('Database Error:', err);
    throw new Error('Failed to fetch customer table.');
  }
}
