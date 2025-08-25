import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class Budget extends Document {
  @Prop({ required: true })
  category: string;

  @Prop({ required: true })
  limit: number;

  @Prop({ required: true, enum: ['monthly', 'yearly'], default: 'monthly' })
  period: 'monthly' | 'yearly';
}

export const BudgetSchema = SchemaFactory.createForClass(Budget);
