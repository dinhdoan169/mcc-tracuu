// Dạng dữ liệu trong public/data.json (do scripts/sync-data.mjs tạo ra)

export type Card = {
  id: string;
  product: string;
  bank: string;
  name: string;
  tier: string;
  note: string;
  source: string;
  /** Trạng thái dữ liệu, ví dụ "Chưa xác minh", "Ngừng phát hành mới" (rỗng nếu bình thường) */
  status: string;
  /** Đường dẫn logo ngân hàng, ví dụ banks/VCB.png (rỗng nếu không có) */
  logo: string;
};

export type Cap = { card: string; group: string; amount: number | null; period: string; note: string };

export type Rule = {
  card: string;
  type: 'MCC' | 'CHANNEL' | 'NAME' | 'ALL';
  value: string;
  rate: number;
  category: string;
  capGroup: string;
  minAmount: number | null;
  note: string;
};

export type Exclusion = {
  product: string;
  type: 'MCC' | 'NAME';
  value: string;
  match: 'EXACT' | 'CONTAINS';
  appliesTo: string;
  note: string;
  source: string;
  /** Chỉ áp dụng ở kênh này; rỗng = mọi kênh */
  channel: '' | Channel;
  /** Tên merchant chứa một trong các chuỗi này thì được miễn loại trừ */
  except: string[];
};

export type Brand = { id: string; name: string; category: string; aliases: string[] };

/** [tên gốc, kênh (0 = POS, 1 = E-COMMERCE), mcc, số lần, brand_id] */
export type MerchantRow = [string, 0 | 1, string, number, string];

export type RawData = {
  generatedAt: string;
  cards: Card[];
  caps: Cap[];
  rules: Rule[];
  exclusions: Exclusion[];
  brands: Brand[];
  mcc: Record<string, string>;
  merchants: MerchantRow[];
};

export type Channel = 'POS' | 'E-COMMERCE';

/** Một giao dịch cần tra: kênh + MCC + tên merchant */
export type Txn = { channel: Channel; mcc: string; name: string };

/** Đối tượng hiện trong kết quả tìm kiếm: một brand hoặc một tên merchant chưa có brand */
export type Entity = {
  key: string;
  kind: 'brand' | 'merchant';
  title: string;
  subtitle: string;
  rows: number[]; // chỉ số trong data.merchants
  weight: number; // tổng số lần xuất hiện
  search: string[]; // chuỗi đã chuẩn hóa để tìm
};
