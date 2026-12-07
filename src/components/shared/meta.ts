import {
  BedDouble,
  Bike,
  Bus,
  Car,
  Ellipsis,
  Footprints,
  Plane,
  ShoppingBag,
  Ticket,
  TrainFront,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import type { Category } from '@/lib/money/types'
import type { TravelMode } from '@/lib/data'

export const CATEGORY_META: Record<Category, { label: string; Icon: LucideIcon; color: string }> = {
  stay: { label: 'Stay', Icon: BedDouble, color: 'var(--chart-1)' },
  food: { label: 'Food', Icon: Utensils, color: 'var(--chart-2)' },
  transport: { label: 'Transport', Icon: Car, color: 'var(--chart-3)' },
  activities: { label: 'Activities', Icon: Ticket, color: 'var(--chart-4)' },
  shopping: { label: 'Shopping', Icon: ShoppingBag, color: 'var(--chart-5)' },
  other: { label: 'Other', Icon: Ellipsis, color: 'var(--muted-foreground)' },
}

export const MODE_META: Record<TravelMode, { label: string; Icon: LucideIcon }> = {
  car: { label: 'Car/Cab', Icon: Car },
  bus: { label: 'Bus', Icon: Bus },
  train: { label: 'Train', Icon: TrainFront },
  flight: { label: 'Flight', Icon: Plane },
  bike: { label: 'Bike/Two-wheeler', Icon: Bike },
  walk: { label: 'Walking', Icon: Footprints },
}
