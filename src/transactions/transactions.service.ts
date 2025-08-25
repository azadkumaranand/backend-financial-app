import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Transaction, TransactionDocument } from './transaction.schema';
import { startOfMonth, endOfMonth, subMonths, format } from "date-fns";

@Injectable()
export class TransactionsService {
  constructor(@InjectModel(Transaction.name) private txModel: Model<TransactionDocument>) {}

  async create(data: Partial<Transaction>): Promise<Transaction> {
    return this.txModel.create(data);
  }

  async findAll(filters: { month?: string; year?: string; type?: "income" | "expense" }) {
    const query: any = {};

    // Filter by type
    if (filters.type) {
      query.type = filters.type;
    }

    // Filter by month + year
    if (filters.month && filters.year) {
      const yearNum = parseInt(filters.year, 10);
      const monthNum = parseInt(filters.month, 10);

      const start = new Date(yearNum, monthNum - 1, 1);
      const end = new Date(yearNum, monthNum, 0, 23, 59, 59, 999);

      query.date = { $gte: start.toISOString(), $lte: end.toISOString() };
    }

    return this.txModel.find(query).sort({ date: -1 }).exec();
  }

  async getSummary(filters: { year?: string, month?: string }) {
    console.log("getSummary called with filters:", filters);
    const match: any = {};

    // Filter by month + year
    if (filters.month && filters.year) {
      const yearNum = parseInt(filters.year, 10);
      const monthNum = parseInt(filters.month, 10);

      const start = new Date(yearNum, monthNum - 1, 1);
      const end = new Date(yearNum, monthNum, 0);

      const startStr = start.toISOString().split("T")[0]; // "2025-08-01"
      const endStr = end.toISOString().split("T")[0];

      match.date = { $gte: startStr, $lte: endStr };
    }
    console.log(match.date);
    const summary = await this.txModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$type',
          totalAmount: { $sum: '$amount' },
        },
      },
    ]);

    const result = { income: 0, expense: 0 };
    summary.forEach((item) => {
      if (item._id === 'income') {
        result.income = item.totalAmount;
      } else if (item._id === 'expense') {
        result.expense = item.totalAmount;
      }
    });

    return result;
  }

  async getMonthlySummary(year: number, month: number) {
    const start = startOfMonth(new Date(year, month - 1));
    const end = endOfMonth(new Date(year, month - 1));

    const [income, expenses] = await Promise.all([
      this.txModel.aggregate([
        { $match: { type: "income", date: { $gte: start, $lte: end } } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      this.txModel.aggregate([
        { $match: { type: "expense", date: { $gte: start, $lte: end } } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);
    console.log('expense and income', expenses, income);
    return {
      income: income[0]?.total || 0,
      expenses: expenses[0]?.total || 0,
    };
  }

  /** 2. Category-wise expense breakdown */
  async getCategorySummary(year: number, month: number) {
    const start = startOfMonth(new Date(year, month - 1));
    const end = endOfMonth(new Date(year, month - 1));

    const raw = await this.txModel.aggregate([
      {
        $match: { type: "expense", date: { $gte: start, $lte: end } },
      },
      {
        $group: { _id: "$category", total: { $sum: "$amount" } },
      },
      {
        $project: { _id: 0, category: "$_id", total: 1 },
      },
      { $sort: { total: -1 } },
    ]);

    // ✅ calculate total expense of the month
    const totalExpense = raw.reduce((sum, r) => sum + r.total, 0);

    // ✅ transform to PieData[]
    const result = raw.map((r) => ({
      name: r.category,
      value: r.total,
      percentage: totalExpense
        ? ((r.total / totalExpense) * 100).toFixed(1) + "%"
        : "0%",
    }));

    return result;
  }



  /** 3. Income vs Expense trend for last X months */
  async getTrend(months: number) {
    const now = new Date();
    const start = startOfMonth(subMonths(now, months - 1));

    const data = await this.txModel.aggregate([
      {
        $match: { date: { $gte: start, $lte: now } },
      },
      {
        $group: {
          _id: {
            year: { $year: "$date" },
            month: { $month: "$date" },
            type: "$type",
          },
          total: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    // transform into [{month: "2025-04", income: X, expenses: Y}]
    const map: Record<string, { month: string; income: number; expenses: number, saving: number }> =
      {};
    const MonthsStr = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (const item of data) {
      const key = MonthsStr[item._id.month - 1] + '-' + String(item._id.year).slice(-2);
      if (!map[key]) {
        map[key] = { month: key, income: 0, expenses: 0, saving: 0};
      }
      if (item._id.type === "income") {
        map[key].income = item.total;
      } else {
        map[key].expenses = item.total;
      }
      map[key].saving = map[key].income - map[key].expenses;
    }

    return Object.values(map);
  }

  /** 4. Top spending categories (all time) */
  async getTopCategories(limit: number) {
    const result = this.txModel.aggregate([
      { $match: { type: "expense" } },
      { $group: { _id: "$category", total: { $sum: "$amount" } } },
      { $project: { _id: 0, category: "$_id", total: 1 } },
      { $sort: { total: -1 } },
      { $limit: limit },
    ]);
    return (await result).map(r => {
      return [r.category, r.total];
    });
  }

  /** 5. This month’s biggest expense transactions */
  async getHighestExpenses(year: number, month: number, limit: number) {
    const start = startOfMonth(new Date(year, month - 1));
    const end = endOfMonth(new Date(year, month - 1));

    return this.txModel
      .find({
        type: "expense",
        date: { $gte: start, $lte: end },
      })
      .sort({ amount: -1 })
      .limit(limit)
      .exec();
  }

  async findOne(id: string): Promise<Transaction | null> {
    return this.txModel.findById(id);
  }

  async update(id: string, data: Partial<Transaction>): Promise<Transaction | null> {
    return this.txModel.findByIdAndUpdate(id, data, { new: true });
  }

  async remove(id: string): Promise<any> {
    return this.txModel.findByIdAndDelete(id);
  }
}
