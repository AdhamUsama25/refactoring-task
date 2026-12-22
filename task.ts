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

enum ORDER_STATUS {
  CREATED,
  UNDER_PROCESS,
  PROCESSED
}

type Item = {
  sku: string;
  name: string;
  price: number;
  qty: number;
  category: ITEM_CATEGORY;
};


type Invoice = {
  customer: Customer;
  items: Item[];
  total: number;
};

type Email = { to: string; subject: string; body: string };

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


// Don't know whither to remove this as dead code, or use it and change behavior 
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

class Order {


  private customer: Customer
  private items: Item[];
  private couponCode: string;
  private express: boolean;
  private giftWrap: boolean;
  private isTest: boolean;
  private total: number;
  private status: ORDER_STATUS

  constructor(order: Order) {

    if (!order.customer) {
      logs.addLog("No Customer")
      throw new Error("No Customer")
    }

    this.customer = order.customer
    this.items = order.items
    this.couponCode = order.couponCode
    this.express = order.express
    this.giftWrap = order.giftWrap
    this.isTest = order.isTest
    this.total = 0
    this.status = ORDER_STATUS.CREATED
  }

  calculateItemsTotal() {
    let total = 0;
    for (const i of this.items) {
      total = total + i.price * i.qty;
    }

    return total;
  }

  getCustomer() { return this.customer }
  isExpress() { return this.express }
  getItems() { return this.items }
  getTotal() { return this.total }
  getCouponCode() { return this.couponCode }
  isGiftWrap() { return this.giftWrap }
  checkIsTest() { return this.isTest }

  setTotal(total: number) {
    if (total < 0) throw new Error("Order total can't be negative");
    this.setTotal(total)
  }

  setStatus(status: ORDER_STATUS) {
    this.status = status
  }
}

const logs = new Log([]);

class DiscountsManager {

  private order: Order;

  constructor(order: Order) {
    this.order = order
  }

  calculateCustomerDiscount(total: number) {
    const customer = this.order.getCustomer()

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
    total: number,
  ) {

    const couponCode = this.order.getCouponCode()

    const coupon = coupons.find((c) => c.code === this.order.getCouponCode());

    if (!coupon?.isApplicable(this.order.getCustomer())) {
      logs.addLog("Invalid coupon " + couponCode);
      return 0;
    }

    return coupon.getDiscountValue(total);
  }

  getTotalDiscount(total: number) {
    return this.calculateCustomerDiscount(total) + this.calculateCouponDiscount(total)
  }
}

class ShippingManager {
  private order: Order

  constructor(order: Order) {
    this.order = order
  }

  calculateShipping(total: number) {
    const shippingType: keyof Shipping = this.order.isExpress() ? "express" : "regular";

    const orderCountry =
      countries.find(
        (c) => c.name.toLowerCase() === this.order.getCustomer()?.country.toLowerCase(),
      ) ?? defaultCountry;

    const orderCity = orderCountry.cities.find(
      (c) => c.name.toLowerCase() === this.order.getCustomer()?.city.toLowerCase(),
    );

    let shipping =
      orderCountry?.shipping?.[shippingType] +
      (orderCity?.shipping[shippingType] ?? 0);

    let w = 0;
    for (const item of this.order.getItems()) {
      w += categoryWMap[item.category] * item.qty;
    }
    if (w > 10) shipping = shipping + (w - 10) * 5;

    if (
      total > NON_REGULAR_CUSTOMER_NO_SHIPPING_THRESHOLD &&
      this.order.getCustomer().type != "regular"
    )
      shipping = 0;

    return shipping;
  }
}


class TaxManager {
  private country: Country

  constructor(countryName: string) {
    this.country =
      countries.find(
        (c) => c.name.toLowerCase() === countryName.toLowerCase(),
      ) ?? defaultCountry;
  }

  calculateTax(total: number) {
    return total * this.country.tax;
  }
}

class PointsManager {

  private order: Order

  constructor(order: Order) {
    this.order = order
  }


  calculateOrderPoints() {
    return Math.floor(this.order.getTotal() / POINTS_FACTOR);
  }

  addOrderPointsToCustomer() {
    const customer = this.order.getCustomer()

    if (customer.type !== CUSTOMER_TYPE.EMPLOYEE) {
      this.order.getCustomer().addPoints(this.calculateOrderPoints());
    }
  }

}

class EmailManager {

  sendEmail(email: Email): void {
    console.log(
      "EMAIL to=" +
      email.to +
      " subject=" +
      email.subject +
      " body=" +
      email.body,
    );
  }

}

export class OrderProcessor {

  private order: Order

  constructor(order: Order) {

    if (order.getItems().length === 0) {
      logs.addLog("No Items")
      throw new Error("No Items")
    }

    this.order = order
  }

  calculateOrderTotal() {

    let total = this.order.calculateItemsTotal()

    total = total -  new DiscountsManager(this.order).getTotalDiscount(total);

    total = total + new ShippingManager(this.order).calculateShipping(total);

    if (this.order.isGiftWrap()) {
      total = total + GIFT_WRAPPING_PRICE;
    }

    total = total + new TaxManager(this.order.getCustomer().country).calculateTax(total);

    total = Math.round(total * 100) / 100;

    this.order.setTotal(total)

    return total
  }


  addOrderToCustomer() {
    if (!this.order.checkIsTest()) {

      const customer = this.order.getCustomer()

      customer.addOrder({
        items: this.order.getItems(),
        total: this.order.getTotal(),
      });

      new PointsManager(this.order).addOrderPointsToCustomer()

      new EmailManager().sendEmail({
        to: customer.email,
        subject: "Order confirmed",
        body:
          "Hi " +
          customer.name +
          ", your total is " +
          this.order.getTotal() +
          " EGP. Shipping to " +
          customer.street +
          ", " +
          customer.city +
          ", " +
          customer.zip +
          ", " +
          customer.country,
      });
    }
  }



  process(): number {
    this.order.setStatus(ORDER_STATUS.UNDER_PROCESS)

    const total = this.calculateOrderTotal();
    this.addOrderToCustomer()

    this.order.setStatus(ORDER_STATUS.PROCESSED)

    logs.addLog(
      "Order processed for " + this.order.getCustomer().email + " total=" + total,
    );

    return total
  }

}

