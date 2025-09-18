import { randomUUID } from "crypto";
import { Product } from "../compiled_proto/app";
import { IDatabase } from "../interfaces";
import { Category, Order, User, UserPatchRequest } from "../types";
import mysql from "mysql2/promise";

export default class MySqlDB implements IDatabase {
  connection: mysql.Connection;

  async init() {
    this.connection = await mysql.createConnection({
      host: process.env.RDS_HOSTNAME,
      user: process.env.RDS_USERNAME,
      password: process.env.RDS_PASSWORD,
      port: parseInt(process.env.RDS_PORT), // Convert port to a number
      database: process.env.RDS_DATABASE,
    });
    console.log("MySQL connected!");
  }

  constructor() {
    this.init();
  }

  async queryProductById(productId) {
    return (await this.connection.query(`SELECT *
                                FROM products
                                WHERE id = "${productId}";`))[0][0] as Product;
  };

  async queryRandomProduct() {
    const [rows] = await this.connection.query(
      "SELECT * FROM products ORDER BY RAND() LIMIT 1;"
    );
    return (rows as Product[])[0];
  };

  queryAllProducts = async (category?: string) => {
    if (category) {
      return (
        await this.connection.query(`SELECT * FROM products WHERE categoryId = "${category}";`)
      )[0] as Product[];
    }
    return (await this.connection.query("SELECT * FROM products;"))[0] as Product[];
  };

  queryAllCategories = async () => {
    return (await this.connection.query("SELECT * FROM categories;"))[0] as Category[];
  };

  queryAllOrders = async () => {
    const [rows] = await this.connection.query(
      `SELECT o.id, o.userId, o.totalAmount, oi.productId, oi.quantity
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.orderId`
    );

    const ordersById = new Map<string, Order>();

    for (const row of rows as any[]) {
      let order = ordersById.get(row.id);
      if (!order) {
        order = {
          id: row.id,
          userId: row.userId,
          totalAmount: row.totalAmount,
          products: [],
        };
        ordersById.set(row.id, order);
      }

      if (row.productId != null) {
        order.products.push({ productId: row.productId, quantity: row.quantity });
      }
    }

    return Array.from(ordersById.values());
  };

  async queryOrdersByUser(id: string) {
    const [rows] = await this.connection.query(
      `SELECT o.id, o.userId, o.totalAmount, oi.productId, oi.quantity
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.orderId
       WHERE o.userId = ?`,
      [id]
    );

    const ordersMap = new Map<string, Order>();

    for (const row of rows as any[]) {
      const orderId = row.id;

      if (!ordersMap.has(orderId)) {
        ordersMap.set(orderId, {
          id: orderId,
          userId: row.userId,
          totalAmount: Number(row.totalAmount),
          products: [],
        });
      }

      if (row.productId) {
        ordersMap.get(orderId).products.push({
          productId: row.productId,
          quantity: row.quantity,
        });
      }
    }

    return Array.from(ordersMap.values());
  };

  queryOrderById = async (id: string) => {
    return (
      await this.connection.query(`SELECT *
                             FROM orders
                             WHERE id = "${id}"`)
    )[0][0];
  };

  queryUserById = async (id: string) => {
    return (
      await this.connection.query(`SELECT id, email, name
                             FROM users
                             WHERE id = "${id}";`)
    )[0][0];
  };

  queryAllUsers = async () => {
    return (await this.connection.query("SELECT id, name, email FROM users"))[0] as User[];
  };

  insertOrder = async (order: Order) => {
    await this.connection.beginTransaction();
    try {
      await this.connection.query(
        "INSERT INTO orders (id, userId, totalAmount) VALUES (?, ?, ?)",
        [order.id, order.userId, order.totalAmount]
      );

      if (order.products && order.products.length > 0) {
        const values = order.products.map(({ productId, quantity }) => [
          randomUUID(),
          order.id,
          productId,
          quantity,
        ]);

        await this.connection.query(
          "INSERT INTO order_items (id, orderId, productId, quantity) VALUES ?",
          [values]
        );
      }

      await this.connection.commit();
    } catch (error) {
      await this.connection.rollback();
      throw error;
    }
  };

  updateUser = async (patch: UserPatchRequest) => {
    const setters: string[] = [];
    const values: Array<string> = [];

    if (patch.email !== undefined) {
      setters.push("email = ?");
      values.push(patch.email);
    }

    if (patch.password !== undefined) {
      setters.push("password = ?");
      values.push(patch.password);
    }

    if (setters.length === 0) {
      return;
    }

    values.push(patch.id);

    await this.connection.query(
      `UPDATE users SET ${setters.join(", ")} WHERE id = ?`,
      values
    );
  };

  // This is to delete the inserted order to avoid database data being contaminated also to make the data in database consistent with that in the json files so the comparison will return true.
  // Feel free to modify this based on your inserOrder implementation
  deleteOrder = async (id: string) => {
    await this.connection.query(
      `DELETE FROM order_items WHERE orderId = ?`,
      [id]
    );
    await this.connection.query(
      `DELETE FROM orders WHERE id = ?`,
      [id]
    );
  };
};
