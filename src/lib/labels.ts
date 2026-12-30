export const paymentStatusLabel = {
  UNPAID: "A pagar",
  PARTIAL: "Sinal pago",
  PAID: "Pago",
  REFUNDED: "Estornado",
} as const;

export const paymentMethodLabel = {
  CASH: "Dinheiro",
  PIX: "PIX",
  CARD: "Cartão",
  STRIPE: "Online",
} as const;

export const assignmentStatusLabel = {
  RESERVED: "Reservado",
  DELIVERED: "Entregue",
  RETURNED: "Devolvido",
  CANCELED: "Cancelado",
} as const;

export const itemStatusLabel = {
  AVAILABLE: "Disponível",
  IN_USE: "Reservado ou na rua",
  UNDER_MAINTENANCE: "Em manutenção",
} as const;

export const maintenanceTypeLabel = {
  DAMAGE: "Dano",
  CLEANING: "Limpeza",
  MISSING_PART: "Peça faltando",
  OTHER: "Outro",
} as const;

export const maintenanceStatusLabel = {
  PENDING: "Pendente",
  IN_PROGRESS: "Em andamento",
  COMPLETED: "Concluída",
} as const;

export const roleLabel = {
  OWNER: "Dono",
  MANAGER: "Gerente",
  STAFF: "Equipe",
} as const;
