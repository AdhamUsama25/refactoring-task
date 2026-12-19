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

const BLACK_FRIDAY_DISCOUNT = 50;
const WELCOME10_DISCOUNT = 0.1;

const EG_REGULAR_SHIPPING = 40;
const EG_EXPRESS_SHIPPING = 80;
const CAIRO_GIZA_SHIPPING_REDUCE = 10;

const GULF_REGULAR_SHIPPING = 150;
const GULF_EXPRESS_SHIPPING = 250;

const DEFAULT_REGULAR_SHIPPING = 300;
const DEFAULT_EXPRESS_SHIPPING = 400;

const ELECTRONICS_W = 2;
const BOOKS_W = 0.5;
const DEFAULT_W = 1;

const NON_REGULAR_CUSTOMER_NO_SHIPPING_THRESHOLD = 1000;

const EG_TAX = 0.14;
const SA_TAX = 0.15;
const AE_TAX = 0.05;

const GIFT_WRAPPING_PRICE = 25

const POINTS_FACTOR = 10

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

type Email = { to: string; subject: string; body: string };

export class Customer {
  public name: string;
  public type: CUSTOMER_TYPE;
  public email: string;
  public street: string;
  public city: string;
  public country: string;
  public zip: string;
  public joinedYear: number;
  public orders: any[] = [];
  public points: number = 0;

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
}

export class OrderProcessor {
  public log: string[] = [];

  calculateItemsTotal(orderItems: Item[]) {
    let total = 0;
    for (const i of orderItems) {
      total = total + i.price * i.qty;
    }

    return total;
  }

  //TODO: move to customer class
  isLoyalCustomer(joinedYear: number) {
    return new Date().getFullYear() - joinedYear > LOYALTY_PERIOD_IN_YEARS;
  }

  calculateCustomerDiscount(customer: Customer, total: number) {
    //TODO: move isLoyal customer to a const

    let discount = 0;
    if (customer.type == CUSTOMER_TYPE.REGULAR) {
      if (total > 500) discount = total * REGULAR_DISCOUNT_PERCENTAGE;
    } else if (customer.type == CUSTOMER_TYPE.GOLD) {
      discount = total * GOLD_DISCOUNT_PERCENTAGE;
      if (this.isLoyalCustomer(customer.joinedYear))
        discount = discount + total * REGULAR_DISCOUNT_PERCENTAGE;
    } else if (customer.type == CUSTOMER_TYPE.PLATINUM) {
      discount = total * PLATINUM_DISCOUNT_PERCENTAGE;
      if (this.isLoyalCustomer(customer.joinedYear))
        discount = discount + total * REGULAR_DISCOUNT_PERCENTAGE;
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
    let couponDiscount = 0;

    if (couponCode != null && couponCode != "") {
      if (couponCode == "WELCOME10" && customer.orders.length == 0) {
        couponDiscount = couponDiscount + total * WELCOME10_DISCOUNT;

        //Business issue: black friday coupon can be used throw november, not just fridays
      } else if (couponCode == "BLACKFRIDAY" && new Date().getMonth() == 10) {
        couponDiscount = couponDiscount + BLACK_FRIDAY_DISCOUNT;
      } else {
        this.log.push("Invalid coupon " + couponCode);
      }
    }

    return couponDiscount;
  }

  calculateShipping(order: Order, total: number) {
    if (!order.customer) return 0;

    let shipping = 0;
    if (order.customer.country == "EG") {
      if (order.express) {
        shipping = EG_EXPRESS_SHIPPING;
      } else {
        shipping = EG_REGULAR_SHIPPING;
      }
      if (order.customer.city == "Cairo" || order.customer.city == "Giza")
        shipping = shipping - CAIRO_GIZA_SHIPPING_REDUCE;
    } else if (
      order.customer.country == "SA" ||
      order.customer.country == "AE"
    ) {
      if (order.express) shipping = GULF_EXPRESS_SHIPPING;
      else shipping = GULF_REGULAR_SHIPPING;
    } else {
      if (order.express) shipping = DEFAULT_EXPRESS_SHIPPING;
      else shipping = DEFAULT_REGULAR_SHIPPING;
    }

    let w = 0;
    for (const item of order.items) {
      if (item.category == "electronics") w += ELECTRONICS_W * item.qty;
      else if (item.category == "books") w += BOOKS_W * item.qty;
      else w += DEFAULT_W * item.qty;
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
    let tax = 0;
    if (customer.country == "EG") tax = total * EG_TAX;
    else if (customer.country == "SA") tax = total * SA_TAX;
    else if (customer.country == "AE") tax = total * AE_TAX;

    return tax;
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

  // TODO: should be a method in Customer class
  // TODO: Refactor calculation
  addOrderPoints(customer: Customer, total: number) {
    customer.points = customer.points + Math.floor(total / POINTS_FACTOR);
    if (customer.type == "employee") customer.points = 0; // employees don't earn points
  }

  process(order: Order): number {
    if (order.customer != null) {
      if (order.items.length > 0) {
        const total = this.calculateTotal(order);

        // TODO: should be a method in customer class
        if (!order.isTest) {
          order.customer.orders.push({
            items: order.items,
            total: total,
            date: new Date(),
          });

          this.addOrderPoints(order.customer, total);

          this.sendEmail({
            to: order.customer.email,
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

          this.log.push(
            "Order processed for " + order.customer.email + " total=" + total,
          );
        }

        return total;
      } else {
        this.log.push("No items");
        return -1;
      }
    } else {
      this.log.push("No customer");
      return -2;
    }
  }

  printInvoice(invoice: Invoice): string {
    let out = "INVOICE\n";
    out += invoice.customer.name + "\n";
    out +=
      invoice.customer.street +
      ", " +
      invoice.customer.city +
      ", " +
      invoice.customer.zip +
      ", " +
      invoice.customer.country +
      "\n";
    out += "----------------\n";
    let sub = 0;
    for (const i of invoice.items) {
      out += i.name + " x" + i.qty + " = " + i.price * i.qty + "\n";
      sub = sub + i.price * i.qty;
    }
    out += "Subtotal: " + sub + "\n";
    let tax = 0;
    if (invoice.customer.country == "EG") tax = 14;
    else if (invoice.customer.country == "SA") tax = 15;
    else if (invoice.customer.country == "AE") tax = 5;
    out += "VAT: " + tax + "%\n";
    out += "TOTAL: " + invoice.total + " EGP\n";
    return out;
  }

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
