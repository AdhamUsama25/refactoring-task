// ============================================================================
//  LEGACY CHECKOUT MODULE
//  This code is running in production and customers are paying through it.
//  TASK: Refactor it. Behavior (including outputs and side effects) must not change.
//  If you think something is a BUG, do NOT silently fix it. Flag it.
// ============================================================================

enum ITEM_CATEGORY {
  ELECTRONICS = "electronics",
  BOOKS = "books",
  OTHER = "other",
}

enum CUSTOMAR_TYPE {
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
  customer: Customer | null; // Flag: custumer shouldn't be null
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
  public type: CUSTOMAR_TYPE;
  public email: string;
  public street: string;
  public city: string;
  public country: string;
  public zip: string;
  public joinedYear: number;
  public orders: any[] = [];
  public points: number = 0;

  constructor(customar: Customer) {
    this.name = customar.name;
    this.type = customar.type;
    this.email = customar.email;
    this.street = customar.street;
    this.city = customar.city;
    this.country = customar.country;
    this.zip = customar.zip;
    this.joinedYear = customar.joinedYear;
  }
}

export class OrderProcessor {
  public log: string[] = [];

  caclulateItemsTotal(orderItems: Item[]) {
    let total = 0;
    for (const i of orderItems) {
      total = total + i.price * i.qty;
    }

    return total;
  }

  calculateCustomerDiscount(customer: Customer, total: number) {
    let d = 0;
    if (customer.type == "regular") {
      if (total > 500) d = total * 0.02;
    } else if (customer.type == "gold") {
      d = total * 0.05;
      if (new Date().getFullYear() - customer.joinedYear > 5)
        d = d + total * 0.02;
    } else if (customer.type == "platinum") {
      d = total * 0.1;
      if (new Date().getFullYear() - customer.joinedYear > 5)
        d = d + total * 0.02;
    } else if (customer.type == "employee") {
      d = total * 0.3;
    }

    return d;
  }

  calculateCopounDiscount(
    customer: Customer,
    couponCode: string,
    total: number,
  ) {
    let c = 0;

    if (couponCode != null && couponCode != "") {
      if (couponCode == "WELCOME10" && customer.orders.length == 0) {
        c = c + total * 0.1;
      } else if (couponCode == "BLACKFRIDAY" && new Date().getMonth() == 10) {
        c = c + 50;
      } else {
        this.log.push("Invalid coupon " + couponCode);
      }
    }

    return c;
  }

  calculateShipping(order: Order, total: number) {
    if (!order.customer) return 0;

    let s = 0;
    if (order.customer.country == "EG") {
      if (order.express) {
        s = 80;
      } else {
        s = 40;
      }
      if (order.customer.city == "Cairo" || order.customer.city == "Giza")
        s = s - 10;
    } else if (
      order.customer.country == "SA" ||
      order.customer.country == "AE"
    ) {
      if (order.express) s = 250;
      else s = 150;
    } else {
      if (order.express) s = 400;
      else s = 300;
    }

    let w = 0;
    for (const i of order.items) {
      if (i.category == "electronics") w += 2 * i.qty;
      else if (i.category == "books") w += 0.5 * i.qty;
      else w += 1 * i.qty;
    }
    if (w > 10) s = s + (w - 10) * 5;

    if (total > 1000 && order.customer.type != "regular") s = 0;

    return s;
  }

  calculateTax(customer: Customer, total: number) {
    let tax = 0;
    if (customer.country == "EG") tax = total * 0.14;
    else if (customer.country == "SA") tax = total * 0.15;
    else if (customer.country == "AE") tax = total * 0.05;

    return tax;
  }

  calculateTotal(order: Order) {
    if (order.customer === null) return 0;

    let total = this.caclulateItemsTotal(order.items);

    //calculate total discount customer + copoun
    let totalDiscount =
      this.calculateCustomerDiscount(order.customer, total) +
      this.calculateCopounDiscount(order.customer, order.couponCode, total);

    total = total - totalDiscount;

    // shipping
    total = total + this.calculateShipping(order, total);

    if (order.giftWrap) {
      total = total + 25;
    }

    // tax
    total = total + this.calculateTax(order.customer, total);

    return Math.round(total * 100) / 100;
  }

  // TODO: should be a method in Customer class
  // TODO: Refactor calculation
  addOrderPoints(customer: Customer, total: number) {
    customer.points = customer.points + Math.floor(total / 10);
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
