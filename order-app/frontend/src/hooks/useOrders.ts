import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createOrder,
  getOrder,
  cancelOrder,
  getMyOrders,
  CreateOrderRequest,
} from '../api/orders.js';

export function useMyOrders(userId: string) {
  return useQuery({
    queryKey: ['orders', userId],
    queryFn: () => getMyOrders(userId),
    enabled: !!userId,
  });
}

export function useOrder(orderId: string) {
  return useQuery({
    queryKey: ['order', orderId],
    queryFn: () => getOrder(orderId),
    enabled: !!orderId,
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (req: CreateOrderRequest) => createOrder(req),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['orders', variables.userId],
      });
    },
  });
}

export function useCancelOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderId: string) => cancelOrder(orderId),
    onSuccess: (_, orderId) => {
      queryClient.invalidateQueries({
        queryKey: ['order', orderId],
      });
      queryClient.invalidateQueries({
        queryKey: ['orders'],
      });
    },
  });
}
