const { ApolloServer } = require('@apollo/server');
const { startStandaloneServer } = require('@apollo/server/standalone');
const fs = require('fs');
const path = require('path');

const DB_ORDERS = path.join(__dirname, 'orders.json');
const DB_NOTIF = path.join(__dirname, 'notifications.json');

const loadData = (file) => {
    if (!fs.existsSync(file)) return [];
    try { return JSON.parse(fs.readFileSync(file)); } catch { return []; }
};
const saveData = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2));

let orders = loadData(DB_ORDERS);
let notifications = loadData(DB_NOTIF);

const typeDefs = `#graphql
  type OrderItem {
    menuId: String
    name: String
    qty: Int
    price: Float
  }

  input OrderItemInput {
    menuId: String
    name: String
    qty: Int
    price: Float
  }

  type Order {
    id: ID!
    tenant: String
    customerName: String
    items: [OrderItem]
    totalPrice: Float
    status: String
    queueNumber: Int
    estimatedTime: String
    createdAt: String
  }

  type Stats {
    revenue: Float
    totalOrders: Int
    pendingOrders: Int
    completedOrders: Int
  }

  type Notification {
    id: ID!
    recipient: String
    message: String
    type: String
    createdAt: String
  }

  type Query {
    orders(tenant: String): [Order]
    myOrders(customerName: String): [Order]
    stats(tenant: String): Stats
    notifications(username: String): [Notification]
  }

  type Mutation {
    createOrder(tenant: String, customerName: String, items: [OrderItemInput]): Order
    updateStatus(id: ID!, status: String): Order
  }
`;

const resolvers = {
  Query: {
    orders: (_, { tenant }) => orders.filter(o => o.tenant === tenant),
    myOrders: (_, { customerName }) => orders.filter(o => o.customerName === customerName).reverse(),
    
    // FIX GRAFIK: Menghitung total revenue dari order yang COMPLETED
    stats: (_, { tenant }) => {
        const tenantOrders = orders.filter(o => o.tenant === tenant);
        return {
            revenue: tenantOrders
                .filter(o => o.status === 'COMPLETED')
                .reduce((acc, cur) => acc + cur.totalPrice, 0),
            totalOrders: tenantOrders.length,
            pendingOrders: tenantOrders.filter(o => o.status !== 'COMPLETED').length,
            completedOrders: tenantOrders.filter(o => o.status === 'COMPLETED').length
        }
    },
    notifications: (_, { username }) => notifications.filter(n => n.recipient === username).reverse()
  },
  Mutation: {
    createOrder: (_, { tenant, customerName, items }) => {
      // Logic Antrian: 1 Transaksi = 1 Nomor Antrian
      const queueNumber = orders.filter(o => o.tenant === tenant && o.status !== 'COMPLETED').length + 1;
      
      const totalPrice = items.reduce((sum, item) => sum + (item.price * item.qty), 0);

      const newOrder = {
        id: Date.now().toString(),
        tenant,
        customerName,
        items, // Simpan Array Item
        totalPrice,
        status: 'PENDING',
        queueNumber,
        estimatedTime: '15-20 Menit',
        createdAt: new Date().toLocaleTimeString()
      };
      
      orders.push(newOrder);
      saveData(DB_ORDERS, orders);

      // Notif Tenant
      notifications.push({
          id: Date.now().toString() + "_t",
          recipient: tenant,
          message: `Order Baru #${queueNumber}: ${items.length} Menu dari ${customerName}`,
          type: 'info',
          createdAt: new Date().toLocaleTimeString()
      });

      // Notif User
      notifications.push({
          id: Date.now().toString() + "_u",
          recipient: customerName,
          message: `Order Berhasil! Antrian #${queueNumber} di ${tenant}`,
          type: 'success',
          createdAt: new Date().toLocaleTimeString()
      });
      saveData(DB_NOTIF, notifications);

      return newOrder;
    },
    updateStatus: (_, { id, status }) => {
        const order = orders.find(o => o.id === id);
        if(order) {
            order.status = status;
            let msg = "";
            if(status === 'COOKING') { order.estimatedTime = 'Sedang Dimasak'; msg = `Pesanan Anda di ${order.tenant} sedang dimasak.`; }
            if(status === 'READY') { order.estimatedTime = 'Siap Diambil'; msg = `Pesanan di ${order.tenant} SIAP diambil!`; }
            if(status === 'COMPLETED') { order.estimatedTime = 'Selesai'; msg = `Terima kasih telah memesan di ${order.tenant}.`; }

            if(msg) {
                notifications.push({
                    id: Date.now().toString() + "_u",
                    recipient: order.customerName,
                    message: msg,
                    type: status === 'READY' ? 'success' : 'info',
                    createdAt: new Date().toLocaleTimeString()
                });
                saveData(DB_NOTIF, notifications);
            }
            saveData(DB_ORDERS, orders);
        }
        return order;
    }
  },
};

const server = new ApolloServer({ typeDefs, resolvers });
(async () => {
    const { url } = await startStandaloneServer(server, { listen: { port: 4000 } });
    console.log(`Order Service Ready at ${url}`);
})();