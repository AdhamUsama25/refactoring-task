// ============================================================================
//  LEGACY CHECKOUT MODULE
//  This code is running in production and customers are paying through it.
//  TASK: Refactor it. Behavior (including outputs and side effects) must not change.
//  If you think something is a BUG, do NOT silently fix it. Flag it.
// ============================================================================

//Business issue,platinum customer takes less discount than regular and gold customers
const REGULAR_DISCOUNT_PERCENTAGE = 0.02;
const GOLD_DISCOUNT_PERCENTAGE = 0.05;
const PLATINUM_DISCOUNT_PERCENTAGE = 0.1;
const EMPLOY_DISCOUNT_PERCENTAGE = 0.3;

const LOYALTY_PERIOD_IN_YEARS = 5;

const NON_REGULAR_CUSTOMER_NO_SHIPPING_THRESHOLD = 1000;

const GIFT_WRAPPING_PRICE = 25;

const POINTS_FACTOR = 10;

enum ITEM_CATEGORY {
  ELECTRONICS = "electronics",
  BOOKS = "books",
  OTHER = "other",
}

enum CUSTOMER_TYPE {
  REGULAR = "regular",
  GOLD = "gold",
  PLATINUM = "platinum",
  EMPLOYEE = "employee",
}

type Item = {
  sku: string;
  name: string;
  price: number;
  qty: number;
  category: ITEM_CATEGORY;
};

type Order = {
  customer: Customer | null; // Flag: customer shouldn't be null
  items: Item[];
  couponCode: string;
  express: boolean;
  giftWrap: boolean;
  isTest: boolean;
};

type Invoice = {
  customer: Customer;
  items: Item[];
  total: number;
};

type Email = { subject: string; body: string };

type Shipping = {
  regular: number;
  express: number;
};
type City = {
  name: string;
  shipping: Shipping;
};
type Country = {
  name: string;
  cities: City[];
  shipping: Shipping;
  tax: number;
};

type Coupon = {
  code: string;
  isApplicable: (customer: Customer) => boolean;
  getDiscountValue: (total: number) => number;
};

const categoryWMap: Record<ITEM_CATEGORY, number> = {
  [ITEM_CATEGORY.BOOKS]: 0.5,
  [ITEM_CATEGORY.ELECTRONICS]: 2,
  [ITEM_CATEGORY.OTHER]: 1,
};

const coupons: Coupon[] = [
  {
    code: "WELCOME10",
    isApplicable: (customer: Customer) => {
      return customer.getOrdersCount() === 0;
    },
    getDiscountValue: (total) => {
      return total * 0.1;
    },
  },
  {
    code: "BLACKFRIDAY",
    isApplicable: () => new Date().getMonth() == 10,
    getDiscountValue: () => 50,
  },
];

const defaultCountry: Country = {
  name: "other",
  tax: 0,
  shipping: {
    regular: 300,
    express: 400,
  },
  cities: [],
};

const countries: Country[] = [
  {
    name: "EG",
    shipping: { regular: 40, express: 80 },
    tax: 0.14,
    cities: [
      {
        name: "Cairo",
        shipping: {
          regular: -10,
          express: -10,
        },
      },
      {
        name: "Giza",
        shipping: {
          regular: -10,
          express: -10,
        },
      },
    ],
  },

  {
    name: "SA",
    cities: [],
    shipping: {
      regular: 150,
      express: 250,
    },
    tax: 0.15,
  },

  {
    name: "AE",
    cities: [],
    shipping: {
      regular: 150,
      express: 250,
    },
    tax: 0.05,
  },
];

export class Customer {
  public name: string;
  public type: CUSTOMER_TYPE;
  public email: string;
  public street: string;
  public city: string;
  public country: string;
  public zip: string;
  public joinedYear: number;
  private orders: any[] = [];
  private points: number = 0;

  constructor(customer: Customer) {
    this.name = customer.name;
    this.type = customer.type;
    this.email = customer.email;
    this.street = customer.street;
    this.city = customer.city;
    this.country = customer.country;
    this.zip = customer.zip;
    this.joinedYear = customer.joinedYear;
  }

  getOrdersCount() {
    return this.orders.length;
  }

  isLoyalCustomer() {
    return (
      [CUSTOMER_TYPE.GOLD, CUSTOMER_TYPE.PLATINUM].includes(this.type) &&
      new Date().getFullYear() - this.joinedYear > LOYALTY_PERIOD_IN_YEARS
    );
  }

  addOrder(order: { items: Item[]; total: number }) {
    this.orders.push({
      items: order.items,
      total: order.total,
      date: new Date(),
    });
  }

  addPoints(points: number) {
    if (this.type === CUSTOMER_TYPE.EMPLOYEE) return;
    this.points += points;
  }

  sendEmail(email: Email): void {
    console.log(
      "EMAIL to=" +
        this.email +
        " subject=" +
        email.subject +
        " body=" +
        email.body,
    );
  }
}

class Log {
  private logs: string[];

  constructor(logs: string[]) {
    this.logs = logs;
  }

  addLog(log: string) {
    this.logs.push(log);
  }
  getLogs() {
    return this.logs;
  }
}

class InvoicePrinter {
  private invoice: Invoice;
  constructor(invoice: Invoice) {
    this.invoice = invoice;
  }

  printInvoice(): string {
    let out = "INVOICE\n";
    out += this.invoice.customer.name + "\n";
    out +=
      this.invoice.customer.street +
      ", " +
      this.invoice.customer.city +
      ", " +
      this.invoice.customer.zip +
      ", " +
      this.invoice.customer.country +
      "\n";
    out += "----------------\n";
    let sub = 0;
    for (const i of this.invoice.items) {
      out += i.name + " x" + i.qty + " = " + i.price * i.qty + "\n";
      sub = sub + i.price * i.qty;
    }
    out += "Subtotal: " + sub + "\n";
    let tax = 0;
    if (this.invoice.customer.country == "EG") tax = 14;
    else if (this.invoice.customer.country == "SA") tax = 15;
    else if (this.invoice.customer.country == "AE") tax = 5;
    out += "VAT: " + tax + "%\n";
    out += "TOTAL: " + this.invoice.total + " EGP\n";
    return out;
  }
}

const logs = new Log([]);

export class OrderProcessor {
  calculateItemsTotal(orderItems: Item[]) {
    let total = 0;
    for (const i of orderItems) {
      total = total + i.price * i.qty;
    }

    return total;
  }

  calculateCustomerDiscount(customer: Customer, total: number) {
    const isLoyal = customer.isLoyalCustomer();

    let discount = 0;
    if (customer.type == CUSTOMER_TYPE.REGULAR) {
      if (total > 500) discount = total * REGULAR_DISCOUNT_PERCENTAGE;
    } else if (customer.type == CUSTOMER_TYPE.GOLD) {
      discount = total * GOLD_DISCOUNT_PERCENTAGE;
      if (isLoyal) discount = discount + total * REGULAR_DISCOUNT_PERCENTAGE;
    } else if (customer.type == CUSTOMER_TYPE.PLATINUM) {
      discount = total * PLATINUM_DISCOUNT_PERCENTAGE;
      if (isLoyal) discount = discount + total * REGULAR_DISCOUNT_PERCENTAGE;
    } else if (customer.type == CUSTOMER_TYPE.EMPLOYEE) {
      discount = total * EMPLOY_DISCOUNT_PERCENTAGE;
    }

    return discount;
  }

  calculateCouponDiscount(
    customer: Customer,
    couponCode: string,
    total: number,
  ) {
    const coupon = coupons.find((c) => c.code === couponCode);

    if (!coupon?.isApplicable(customer)) {
      logs.addLog("Invalid coupon " + couponCode);
      return 0;
    }

    return coupon.getDiscountValue(total);
  }

  calculateShipping(order: Order, total: number) {
    if (!order.customer) return 0;

    const shippingType: keyof Shipping = order.express ? "express" : "regular";

    const orderCountry =
      countries.find(
        (c) => c.name.toLowerCase() === order.customer?.country.toLowerCase(),
      ) ?? defaultCountry;

    const orderCity = orderCountry.cities.find(
      (c) => c.name.toLowerCase() === order.customer?.city.toLowerCase(),
    );

    let shipping =
      orderCountry?.shipping?.[shippingType] +
      (orderCity?.shipping[shippingType] ?? 0);

    let w = 0;
    for (const item of order.items) {
      w += categoryWMap[item.category] * item.qty;
    }
    if (w > 10) shipping = shipping + (w - 10) * 5;

    if (
      total > NON_REGULAR_CUSTOMER_NO_SHIPPING_THRESHOLD &&
      order.customer.type != "regular"
    )
      shipping = 0;

    return shipping;
  }

  calculateTax(customer: Customer, total: number) {
    const orderCountry =
      countries.find(
        (c) => c.name.toLowerCase() === customer?.country.toLowerCase(),
      ) ?? defaultCountry;

    return total * orderCountry.tax;
  }

  calculateTotal(order: Order) {
    if (order.customer === null) return 0;

    let total = this.calculateItemsTotal(order.items);

    //calculate total discount (customer + coupon)
    let totalDiscount =
      this.calculateCustomerDiscount(order.customer, total) +
      this.calculateCouponDiscount(order.customer, order.couponCode, total);

    total = total - totalDiscount;

    // shipping
    total = total + this.calculateShipping(order, total);

    if (order.giftWrap) {
      total = total + GIFT_WRAPPING_PRICE;
    }

    // tax
    total = total + this.calculateTax(order.customer, total);

    return Math.round(total * 100) / 100;
  }

  calculateOrderPoints(total: number) {
    return Math.floor(total / POINTS_FACTOR);
  }

  process(order: Order): number {
    if (order.customer != null) {
      if (order.items.length > 0) {
        const total = this.calculateTotal(order);

        if (!order.isTest) {
          order.customer.addOrder({
            items: order.items,
            total: total,
          });

          const orderPoints = this.calculateOrderPoints(total);

          order.customer.addPoints(orderPoints);

          order.customer.sendEmail({
            subject: "Order confirmed",
            body:
              "Hi " +
              order.customer.name +
              ", your total is " +
              total +
              " EGP. Shipping to " +
              order.customer.street +
              ", " +
              order.customer.city +
              ", " +
              order.customer.zip +
              ", " +
              order.customer.country,
          });

          logs.addLog(
            "Order processed for " + order.customer.email + " total=" + total,
          );
        }

        return total;
      } else {
        logs.addLog("No items");
        return -1;
      }
    } else {
      logs.addLog("No customer");
      return -2;
    }
  }
}
