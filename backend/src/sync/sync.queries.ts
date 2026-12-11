export const INVENTORY_ITEMS_QUERY = `
  query SyncInventoryItems($first: Int!, $after: String) {
    inventoryItems(first: $first, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        sku
        tracked
        requiresShipping
        updatedAt
        variants(first: 1) {
          nodes {
            title
            product {
              title
            }
          }
        }
        inventoryLevels(first: 20) {
          nodes {
            updatedAt
            location {
              id
              name
            }
            quantities(names: ["available"]) {
              name
              quantity
            }
          }
        }
      }
    }
  }
`;

export const ORDERS_QUERY = `
  query SyncOrders($first: Int!, $after: String) {
    orders(first: $first, after: $after, sortKey: UPDATED_AT) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        name
        currencyCode
        totalPriceSet {
          shopMoney {
            amount
          }
        }
        currentTotalPriceSet {
          shopMoney {
            amount
          }
        }
        totalReceivedSet {
          shopMoney {
            amount
          }
        }
        totalRefundedSet {
          shopMoney {
            amount
          }
        }
        displayFinancialStatus
        displayFulfillmentStatus
        cancelledAt
        test
        createdAt
        updatedAt
        refunds(first: 20) {
          id
          createdAt
          note
          totalRefundedSet {
            shopMoney {
              amount
              currencyCode
            }
          }
          refundLineItems(first: 10) {
            nodes {
              restockType
            }
          }
        }
      }
    }
  }
`;

export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface ShopifyInventoryLevelNode {
  updatedAt: string;
  location: {
    id: string;
    name: string;
  };
  quantities: Array<{
    name: string;
    quantity: number;
  }>;
}

export interface ShopifyInventoryItemNode {
  id: string;
  sku: string | null;
  tracked: boolean;
  requiresShipping: boolean;
  updatedAt: string;
  variants: {
    nodes: Array<{
      title: string;
      product: {
        title: string;
      };
    }>;
  };
  inventoryLevels: {
    nodes: ShopifyInventoryLevelNode[];
  };
}

export interface SyncInventoryItemsResponse {
  inventoryItems: {
    pageInfo: PageInfo;
    nodes: ShopifyInventoryItemNode[];
  };
}

export interface ShopifyRefundNode {
  id: string;
  createdAt: string;
  note: string | null;
  totalRefundedSet: {
    shopMoney: {
      amount: string;
      currencyCode: string;
    };
  };
  refundLineItems: {
    nodes: Array<{
      restockType: string;
    }>;
  };
}

export interface ShopifyOrderNode {
  id: string;
  name: string;
  currencyCode: string;
  totalPriceSet: {
    shopMoney: {
      amount: string;
    };
  };
  currentTotalPriceSet: {
    shopMoney: {
      amount: string;
    };
  };
  totalReceivedSet: {
    shopMoney: {
      amount: string;
    };
  };
  totalRefundedSet: {
    shopMoney: {
      amount: string;
    };
  };
  displayFinancialStatus: string | null;
  displayFulfillmentStatus: string | null;
  cancelledAt: string | null;
  test: boolean;
  createdAt: string;
  updatedAt: string;
  refunds: ShopifyRefundNode[];
}

export interface SyncOrdersResponse {
  orders: {
    pageInfo: PageInfo;
    nodes: ShopifyOrderNode[];
  };
}
