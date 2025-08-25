import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Query } from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { CreateTransactionDto, UpdateTransactionDto } from './dto/transaction.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly txService: TransactionsService) {}

  @Post()
  create(@Body() body: CreateTransactionDto) {
    return this.txService.create({
      ...body,
      date: new Date(body.date),
    });
  }

  @Get()
  findAll(
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('type') type?: "income" | "expense",
  ) {
    return this.txService.findAll({ month, year, type });
  }

  @Get('summary')
  getSummary(@Query("month") month: string, @Query("year") year: string) {
    console.log("Controller getSummary called with:", { month, year });
    return this.txService.getMonthlySummary(+year, +month);
  }

  @Get("category-summary")
  getCategorySummary(@Query("month") month: string, @Query("year") year: string) {
    return this.txService.getCategorySummary(+year, +month);
  }

  @Get("trend")
  getTrend(@Query("months") months: string) {
    return this.txService.getTrend(+months || 6);
  }

  @Get("top-categories")
  getTopCategories(@Query("limit") limit: string) {
    return this.txService.getTopCategories(+limit || 5);
  }

  @Get("highest-expenses")
  getHighestExpenses(
    @Query("month") month: string,
    @Query("year") year: string,
    @Query("limit") limit: string
  ) {
    return this.txService.getHighestExpenses(+year, +month, +limit || 5);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.txService.findOne(id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: UpdateTransactionDto) {
    return this.txService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.txService.remove(id);
  }
}
