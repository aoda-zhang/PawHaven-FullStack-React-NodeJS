import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class HttpSuccessInterceptor<T> implements NestInterceptor<T, any> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() === 'http') {
      const request = context.switchToHttp().getRequest<{ path?: string }>();
      const path = (request?.path ?? '').replace(/\\/+$/, '');
      if (
        path.endsWith('/health/live') ||
        path.endsWith('/health/ready')
      ) {
        return next.handle();
      }
    }

    return next.handle().pipe(
      map((data) => {
        return {
          status: 200,
          isSuccess: true,
          message: 'Request successful',
          code: 'OK',
          data,
        };
      }),
    );
  }
}
