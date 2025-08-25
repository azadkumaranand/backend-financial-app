import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Budget } from './schemas/budget.schema';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';

@Injectable()
export class BudgetsService {
  constructor(
    @InjectModel(Budget.name) private readonly budgetModel: Model<Budget>,
  ) {}

  async findAll(): Promise<Budget[]> {
    return this.budgetModel.find().exec();
  }

  async create(dto: CreateBudgetDto): Promise<Budget> {
    const budget = new this.budgetModel(dto);
    return budget.save();
  }

  async update(id: string, dto: UpdateBudgetDto): Promise<Budget> {
    const budget = await this.budgetModel.findByIdAndUpdate(id, dto, {
      new: true,
    });
    if (!budget) throw new NotFoundException(`Budget with id ${id} not found`);
    return budget;
  }

  async remove(id: string): Promise<void> {
    const result = await this.budgetModel.findByIdAndDelete(id);
    if (!result) throw new NotFoundException(`Budget with id ${id} not found`);
  }
}
