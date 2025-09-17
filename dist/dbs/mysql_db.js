"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const promise_1 = __importDefault(require("mysql2/promise"));
class MySqlDB {
    init() {
        return __awaiter(this, void 0, void 0, function* () {
            this.connection = yield promise_1.default.createConnection({
                host: process.env.RDS_HOSTNAME,
                user: process.env.RDS_USERNAME,
                password: process.env.RDS_PASSWORD,
                port: parseInt(process.env.RDS_PORT), // Convert port to a number
                database: process.env.RDS_DATABASE,
            });
            console.log("MySQL connected!");
        });
    }
    constructor() {
        this.queryAllProducts = (category) => __awaiter(this, void 0, void 0, function* () {
            if (category) {
                return (yield this.connection.query(`SELECT * FROM products WHERE categoryId = "${category}";`))[0];
            }
            return (yield this.connection.query("SELECT * FROM products;"))[0];
        });
        this.queryAllCategories = () => __awaiter(this, void 0, void 0, function* () {
            return (yield this.connection.query("SELECT * FROM categories;"))[0];
        });
        this.queryAllOrders = () => __awaiter(this, void 0, void 0, function* () {
            const [rows] = yield this.connection.query(`SELECT o.id, o.userId, o.totalAmount, oi.productId, oi.quantity
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.orderId`);
            const ordersById = new Map();
            for (const row of rows) {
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
        });
        this.queryOrderById = (id) => __awaiter(this, void 0, void 0, function* () {
            return (yield this.connection.query(`SELECT *
                             FROM orders
                             WHERE id = "${id}"`))[0][0];
        });
        this.queryUserById = (id) => __awaiter(this, void 0, void 0, function* () {
            return (yield this.connection.query(`SELECT id, email, name
                             FROM users
                             WHERE id = "${id}";`))[0][0];
        });
        this.queryAllUsers = () => __awaiter(this, void 0, void 0, function* () {
            return (yield this.connection.query("SELECT id, name, email FROM users"))[0];
        });
        this.insertOrder = (order) => __awaiter(this, void 0, void 0, function* () {
            yield this.connection.beginTransaction();
            try {
                yield this.connection.query("INSERT INTO orders (id, userId, totalAmount) VALUES (?, ?, ?)", [order.id, order.userId, order.totalAmount]);
                if (order.products && order.products.length > 0) {
                    const values = order.products.map(({ productId, quantity }) => [
                        order.id,
                        productId,
                        quantity,
                    ]);
                    yield this.connection.query("INSERT INTO order_items (orderId, productId, quantity) VALUES ?", [values]);
                }
                yield this.connection.commit();
            }
            catch (error) {
                yield this.connection.rollback();
                throw error;
            }
        });
        this.updateUser = (patch) => __awaiter(this, void 0, void 0, function* () {
            const setters = [];
            const values = [];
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
            yield this.connection.query(`UPDATE users SET ${setters.join(", ")} WHERE id = ?`, values);
        });
        // This is to delete the inserted order to avoid database data being contaminated also to make the data in database consistent with that in the json files so the comparison will return true.
        // Feel free to modify this based on your inserOrder implementation
        this.deleteOrder = (id) => __awaiter(this, void 0, void 0, function* () {
            yield this.connection.query(`DELETE FROM order_items WHERE orderId = ?`, [id]);
            yield this.connection.query(`DELETE FROM orders WHERE id = ?`, [id]);
        });
        this.init();
    }
    queryProductById(productId) {
        return __awaiter(this, void 0, void 0, function* () {
            return (yield this.connection.query(`SELECT *
                                FROM products
                                WHERE id = "${productId}";`))[0][0];
        });
    }
    ;
    queryRandomProduct() {
        return __awaiter(this, void 0, void 0, function* () {
            const [rows] = yield this.connection.query("SELECT * FROM products ORDER BY RAND() LIMIT 1;");
            return rows[0];
        });
    }
    ;
    queryOrdersByUser(id) {
        return __awaiter(this, void 0, void 0, function* () {
            const [rows] = yield this.connection.query(`SELECT o.id, o.userId, o.totalAmount, oi.productId, oi.quantity
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.orderId
       WHERE o.userId = ?`, [id]);
            const ordersMap = new Map();
            for (const row of rows) {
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
        });
    }
    ;
}
exports.default = MySqlDB;
;
//# sourceMappingURL=mysql_db.js.map