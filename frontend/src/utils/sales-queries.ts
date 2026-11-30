import type { QueryClient } from '@tanstack/react-query';

export function invalidateSalesQueries(queryClient: QueryClient) {
    queryClient.invalidateQueries({ queryKey: ['sales-summary'] });
    queryClient.invalidateQueries({ queryKey: ['sales-forecast'] });
    queryClient.invalidateQueries({ queryKey: ['sales-performance'] });
    queryClient.invalidateQueries({ queryKey: ['sales-pipeline-stage'] });
    queryClient.invalidateQueries({ queryKey: ['sales-won-trend'] });
}