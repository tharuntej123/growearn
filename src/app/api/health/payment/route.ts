import { NextResponse } from 'next/server';
import { PaymentService } from '@/services/payment/payment.service';

export async function GET() {
  try {
    const health = PaymentService.getPaymentHealth();
    return NextResponse.json(
      {
        status: health.productionReady ? 'HEALTHY' : 'CONFIGURATION_INCOMPLETE',
        health,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (_e) {
    const error = _e as Error;
    return NextResponse.json(
      {
        status: 'UNHEALTHY',
        error: error.message || 'Payment health check failed',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
