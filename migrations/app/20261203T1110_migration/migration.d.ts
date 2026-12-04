#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/2eb350cb953a12c33ad036af920f172e33e5e3c450f8ac229673e668fbdb0fc8/contract';
import type { Contract as End } from '../../snapshots/71ad1981f8db0d6b27e4665e73be8fb01b10f436d373d4f4887ded0b50121748/contract';
import type { SqlMigrationPlanOperation } from '@prisma/orm-postgres/family/control';
import { Migration } from '@prisma/orm-postgres/migration';
import type { PostgresPlanTargetDetails } from '@prisma/orm-postgres/target/planner-target-details';
export default class M extends Migration<Start, End> {
    readonly startContractJson: {
        _generated: {
            message: string;
            regenerate: string;
            warning: string;
        };
        capabilities: {
            postgres: {
                distinctOn: boolean;
                forKeyShare: boolean;
                forNoKeyUpdate: boolean;
                jsonAgg: boolean;
                lateral: boolean;
                limit: boolean;
                orderBy: boolean;
                returning: boolean;
            };
            sql: {
                checkConstraint: boolean;
                defaultInInsert: boolean;
                enums: boolean;
                forShare: boolean;
                forUpdate: boolean;
                insertOnConflictSkip: boolean;
                insertOnConflictTarget: boolean;
                insertOnConflictWithoutTarget: boolean;
                jsonAgg: boolean;
                jsonAggWithoutTruncation: boolean;
                lateral: boolean;
                lockNowait: boolean;
                lockOf: boolean;
                lockSkipLocked: boolean;
                outerReferencesInDerivedTables: boolean;
                returning: boolean;
                scalarList: boolean;
            };
        };
        domain: {
            namespaces: {
                public: {
                    enum: {
                        BatteryStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        ErasureRequestStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        IncidentMessageKind: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        IncidentStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        InventoryItemKind: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        InventoryMovementKind: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        LedgerDirection: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        LedgerTransactionKind: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        PaymentStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        ReadingDirection: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        SwapStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        UserType: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        ViolationSeverity: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        ViolationStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                    };
                    models: {
                        Agent: {
                            fields: {
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                email: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                phone: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                portalUser: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                topUpReceipts: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    createdAt: {
                                        column: string;
                                    };
                                    email: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    phone: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        AgentTopUpReceipt: {
                            fields: {
                                actorUserId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                agentId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                balanceAfter: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                balanceBefore: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                cashCollected: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currency: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                discountAmount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                discountCode: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                document: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                idempotencyKey: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ledgerTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                locale: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ownerId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                pricingVersion: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                receiptNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reprintCount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                riderUserId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                taxAmount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                taxRateBps: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                walletCredit: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                walletId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                agent: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                owner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderUser: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    actorUserId: {
                                        column: string;
                                    };
                                    agentId: {
                                        column: string;
                                    };
                                    balanceAfter: {
                                        column: string;
                                    };
                                    balanceBefore: {
                                        column: string;
                                    };
                                    cashCollected: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currency: {
                                        column: string;
                                    };
                                    discountAmount: {
                                        column: string;
                                    };
                                    discountCode: {
                                        column: string;
                                    };
                                    document: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    idempotencyKey: {
                                        column: string;
                                    };
                                    ledgerTransactionId: {
                                        column: string;
                                    };
                                    locale: {
                                        column: string;
                                    };
                                    ownerId: {
                                        column: string;
                                    };
                                    pricingVersion: {
                                        column: string;
                                    };
                                    receiptNumber: {
                                        column: string;
                                    };
                                    reprintCount: {
                                        column: string;
                                    };
                                    riderUserId: {
                                        column: string;
                                    };
                                    taxAmount: {
                                        column: string;
                                    };
                                    taxRateBps: {
                                        column: string;
                                    };
                                    walletCredit: {
                                        column: string;
                                    };
                                    walletId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        AuditLog: {
                            fields: {
                                action: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                actor: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                details: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                entityId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                entityType: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                swapTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                swapTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    action: {
                                        column: string;
                                    };
                                    actor: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    details: {
                                        column: string;
                                    };
                                    entityId: {
                                        column: string;
                                    };
                                    entityType: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    swapTransactionId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Battery: {
                            fields: {
                                batteryType: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                capacity: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                cycleCount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                manufacturer: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                model: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                oem: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                serialNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                soc: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                soh: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                voltage: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                bike: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                inventoryItem: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                newSwapTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                oldSwapTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                readings: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                station: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    batteryType: {
                                        column: string;
                                    };
                                    capacity: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    cycleCount: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    manufacturer: {
                                        column: string;
                                    };
                                    model: {
                                        column: string;
                                    };
                                    oem: {
                                        column: string;
                                    };
                                    serialNumber: {
                                        column: string;
                                    };
                                    soc: {
                                        column: string;
                                    };
                                    soh: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    voltage: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        BatteryReading: {
                            fields: {
                                batteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                cycleCount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                direction: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                recordedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                soc: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                soh: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                swapTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                voltage: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                battery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    batteryId: {
                                        column: string;
                                    };
                                    cycleCount: {
                                        column: string;
                                    };
                                    direction: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    recordedAt: {
                                        column: string;
                                    };
                                    soc: {
                                        column: string;
                                    };
                                    soh: {
                                        column: string;
                                    };
                                    swapTransactionId: {
                                        column: string;
                                    };
                                    voltage: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Bike: {
                            fields: {
                                chassisNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currentBatteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                image: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                model: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ownerId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                plateNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                serialNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                currentBattery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                inventoryItem: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                owner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                transactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                user: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    chassisNumber: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currentBatteryId: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    image: {
                                        column: string;
                                    };
                                    model: {
                                        column: string;
                                    };
                                    ownerId: {
                                        column: string;
                                    };
                                    plateNumber: {
                                        column: string;
                                    };
                                    serialNumber: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        CompanyAccount: {
                            fields: {
                                accountNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                balance: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                bankName: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currency: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                ledgerLines: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    accountNumber: {
                                        column: string;
                                    };
                                    balance: {
                                        column: string;
                                    };
                                    bankName: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currency: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        ErasureRequest: {
                            fields: {
                                approvedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                approvedById: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                completedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reason: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                requestedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                approvedBy: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                user: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    approvedAt: {
                                        column: string;
                                    };
                                    approvedById: {
                                        column: string;
                                    };
                                    completedAt: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    reason: {
                                        column: string;
                                    };
                                    requestedAt: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Incident: {
                            fields: {
                                batteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                damagedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                damagedById: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                dismissedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                dismissedById: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                image: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reporterId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                swapTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                trackId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                battery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                damagedBy: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                dismissedBy: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                messages: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                reporter: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                station: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    batteryId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    damagedAt: {
                                        column: string;
                                    };
                                    damagedById: {
                                        column: string;
                                    };
                                    dismissedAt: {
                                        column: string;
                                    };
                                    dismissedById: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    image: {
                                        column: string;
                                    };
                                    reporterId: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    swapTransactionId: {
                                        column: string;
                                    };
                                    trackId: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        IncidentMessage: {
                            fields: {
                                authorId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                body: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                incidentId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                            };
                            relations: {
                                author: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incident: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    authorId: {
                                        column: string;
                                    };
                                    body: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    incidentId: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        InventoryItem: {
                            fields: {
                                batteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                bikeId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                notes: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                receivedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                battery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                bike: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                movements: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    batteryId: {
                                        column: string;
                                    };
                                    bikeId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                    notes: {
                                        column: string;
                                    };
                                    receivedAt: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        InventoryMovement: {
                            fields: {
                                actorUserId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                batteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                bikeId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                details: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                inventoryItemId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                            };
                            relations: {
                                actor: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                inventoryItem: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    actorUserId: {
                                        column: string;
                                    };
                                    batteryId: {
                                        column: string;
                                    };
                                    bikeId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    details: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    inventoryItemId: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        LedgerLine: {
                            fields: {
                                amount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                companyAccountId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                direction: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                revenueAccountId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                transactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                walletId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                companyAccount: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                revenueAccount: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                transaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    amount: {
                                        column: string;
                                    };
                                    companyAccountId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    direction: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    revenueAccountId: {
                                        column: string;
                                    };
                                    transactionId: {
                                        column: string;
                                    };
                                    walletId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        LedgerTransaction: {
                            fields: {
                                actorUserId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                description: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                externalReference: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                idempotencyKey: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                swapTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                walletId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                actor: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                agentTopUpReceipt: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                lines: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    actorUserId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    description: {
                                        column: string;
                                    };
                                    externalReference: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    idempotencyKey: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                    swapTransactionId: {
                                        column: string;
                                    };
                                    walletId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        NfcCard: {
                            fields: {
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                serialNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                token: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                type: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                transactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                user: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    serialNumber: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    token: {
                                        column: string;
                                    };
                                    type: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Owner: {
                            fields: {
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                email: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                phone: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                bikes: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                portalUser: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riders: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                topUpReceipts: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    createdAt: {
                                        column: string;
                                    };
                                    email: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    phone: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Permission: {
                            fields: {
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                roleId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                role: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    roleId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        ReceiptSequence: {
                            fields: {
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                lastValue: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                prefix: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {};
                            storage: {
                                fields: {
                                    id: {
                                        column: string;
                                    };
                                    lastValue: {
                                        column: string;
                                    };
                                    prefix: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        RevenueAccount: {
                            fields: {
                                balance: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                code: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currency: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                ledgerLines: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    balance: {
                                        column: string;
                                    };
                                    code: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currency: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Role: {
                            fields: {
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                permissions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                users: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Station: {
                            fields: {
                                address: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                chargingCapacity: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                code: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                latitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                longitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                model: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                photo: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                batteries: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                operators: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                transactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                violations: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    address: {
                                        column: string;
                                    };
                                    chargingCapacity: {
                                        column: string;
                                    };
                                    code: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    latitude: {
                                        column: string;
                                    };
                                    longitude: {
                                        column: string;
                                    };
                                    model: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    photo: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        SwapTransaction: {
                            fields: {
                                assignedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                batteryPercentagePhotoUrl: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                bikeId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                cancelledAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                cardId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                completedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                failedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                fee: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                fullBatteryFee: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                incomingSoc: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                newBatteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                notes: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                oldBatteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                outgoingSoc: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                paymentReference: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                paymentStatus: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                swapperId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                walletBalanceAfter: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                auditLogs: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                bike: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                card: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                newBattery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                oldBattery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                readings: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                station: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapper: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                user: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    assignedAt: {
                                        column: string;
                                    };
                                    batteryPercentagePhotoUrl: {
                                        column: string;
                                    };
                                    bikeId: {
                                        column: string;
                                    };
                                    cancelledAt: {
                                        column: string;
                                    };
                                    cardId: {
                                        column: string;
                                    };
                                    completedAt: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    failedAt: {
                                        column: string;
                                    };
                                    fee: {
                                        column: string;
                                    };
                                    fullBatteryFee: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    incomingSoc: {
                                        column: string;
                                    };
                                    newBatteryId: {
                                        column: string;
                                    };
                                    notes: {
                                        column: string;
                                    };
                                    oldBatteryId: {
                                        column: string;
                                    };
                                    outgoingSoc: {
                                        column: string;
                                    };
                                    paymentReference: {
                                        column: string;
                                    };
                                    paymentStatus: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    swapperId: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                    walletBalanceAfter: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        User: {
                            fields: {
                                address: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                email: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                erasedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                firstName: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                image: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                isActive: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                lastLoginAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                lastName: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                latitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                longitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                nationalId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ownerId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                passwordHash: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                phone: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                roleId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                type: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                username: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                assignedBikes: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                assignedStation: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                damagedIncidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                dismissedIncidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                erasureApprovals: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                erasureRequests: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                fleetOwner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incidentMessages: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                inventoryMovements: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                nfcCards: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                offendingViolations: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                portalAgent: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                proprietorOwner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                reportedIncidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                reportedViolations: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderSwaps: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderTopUpReceipts: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderWallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                role: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapsAsSwapper: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    address: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    email: {
                                        column: string;
                                    };
                                    erasedAt: {
                                        column: string;
                                    };
                                    firstName: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    image: {
                                        column: string;
                                    };
                                    isActive: {
                                        column: string;
                                    };
                                    lastLoginAt: {
                                        column: string;
                                    };
                                    lastName: {
                                        column: string;
                                    };
                                    latitude: {
                                        column: string;
                                    };
                                    longitude: {
                                        column: string;
                                    };
                                    nationalId: {
                                        column: string;
                                    };
                                    ownerId: {
                                        column: string;
                                    };
                                    passwordHash: {
                                        column: string;
                                    };
                                    phone: {
                                        column: string;
                                    };
                                    roleId: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    type: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    username: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Violation: {
                            fields: {
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                image: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                occurredAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                offenderId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reason: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reporterId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                severity: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                title: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                trackId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                offender: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                reporter: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                station: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    image: {
                                        column: string;
                                    };
                                    occurredAt: {
                                        column: string;
                                    };
                                    offenderId: {
                                        column: string;
                                    };
                                    reason: {
                                        column: string;
                                    };
                                    reporterId: {
                                        column: string;
                                    };
                                    severity: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    title: {
                                        column: string;
                                    };
                                    trackId: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Wallet: {
                            fields: {
                                agentId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                balance: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currency: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ownerId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                agent: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerLines: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                owner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderUser: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                topUpReceipts: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    agentId: {
                                        column: string;
                                    };
                                    balance: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currency: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    ownerId: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                    };
                };
            };
        };
        execution: {
            executionHash: string;
            mutations: {
                defaults: {
                    onCreate: {
                        id: string;
                        kind: string;
                        params: {
                            precision: number;
                        };
                    };
                    onUpdate: {
                        id: string;
                        kind: string;
                        params: {
                            precision: number;
                        };
                    };
                    ref: {
                        entry: string;
                        field: string;
                        namespace: string;
                    };
                }[];
            };
        };
        extensions: {};
        meta: {};
        profileHash: string;
        roots: {
            Agent: {
                model: string;
                namespace: string;
            };
            AgentTopUpReceipt: {
                model: string;
                namespace: string;
            };
            AuditLog: {
                model: string;
                namespace: string;
            };
            Battery: {
                model: string;
                namespace: string;
            };
            BatteryReading: {
                model: string;
                namespace: string;
            };
            Bike: {
                model: string;
                namespace: string;
            };
            CompanyAccount: {
                model: string;
                namespace: string;
            };
            ErasureRequest: {
                model: string;
                namespace: string;
            };
            Incident: {
                model: string;
                namespace: string;
            };
            IncidentMessage: {
                model: string;
                namespace: string;
            };
            InventoryItem: {
                model: string;
                namespace: string;
            };
            InventoryMovement: {
                model: string;
                namespace: string;
            };
            LedgerLine: {
                model: string;
                namespace: string;
            };
            LedgerTransaction: {
                model: string;
                namespace: string;
            };
            NfcCard: {
                model: string;
                namespace: string;
            };
            Owner: {
                model: string;
                namespace: string;
            };
            Permission: {
                model: string;
                namespace: string;
            };
            ReceiptSequence: {
                model: string;
                namespace: string;
            };
            RevenueAccount: {
                model: string;
                namespace: string;
            };
            Role: {
                model: string;
                namespace: string;
            };
            Station: {
                model: string;
                namespace: string;
            };
            SwapTransaction: {
                model: string;
                namespace: string;
            };
            User: {
                model: string;
                namespace: string;
            };
            Violation: {
                model: string;
                namespace: string;
            };
            Wallet: {
                model: string;
                namespace: string;
            };
        };
        schemaVersion: string;
        storage: {
            namespaces: {
                public: {
                    entries: {
                        table: {
                            Agent: {
                                columns: {
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    email: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    phone: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        unique: string[];
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            AgentTopUpReceipt: {
                                columns: {
                                    actorUserId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    agentId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    balanceAfter: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    balanceBefore: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    cashCollected: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currency: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    discountAmount: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    discountCode: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    document: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    idempotencyKey: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    ledgerTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    locale: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    ownerId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    pricingVersion: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    receiptNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    reprintCount: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    riderUserId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    taxAmount: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    taxRateBps: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    walletCredit: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    walletId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: ({
                                    index: {
                                        unique: string[];
                                        name?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                } | {
                                    index: {
                                        name: string;
                                        unique?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                })[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            AuditLog: {
                                columns: {
                                    action: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    actor: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    details: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    entityId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    entityType: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    swapTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            Battery: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    batteryType: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    capacity: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    cycleCount: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    manufacturer: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    model: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    oem: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    serialNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    soc: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    soh: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    voltage: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            BatteryReading: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    batteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    cycleCount: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    direction: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    recordedAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    soc: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    soh: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    swapTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    voltage: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Bike: {
                                columns: {
                                    chassisNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currentBatteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    image: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    model: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    ownerId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    plateNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    serialNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: ({
                                    index: {
                                        name: string;
                                        unique?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                } | {
                                    index: {
                                        unique: string[];
                                        name?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                })[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            CompanyAccount: {
                                columns: {
                                    accountNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    balance: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    bankName: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currency: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            ErasureRequest: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    approvedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    approvedById: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    completedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    reason: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    requestedAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            Incident: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    batteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    damagedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    damagedById: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    dismissedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    dismissedById: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    image: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    reporterId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    swapTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    trackId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            IncidentMessage: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    authorId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    body: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    incidentId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                };
                                foreignKeys: ({
                                    index: {
                                        name: string;
                                    };
                                    onDelete: string;
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                } | {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    onDelete?: undefined;
                                })[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            InventoryItem: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    batteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    bikeId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    notes: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    receivedAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        unique: string[];
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            InventoryMovement: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    actorUserId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    batteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    bikeId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    details: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    inventoryItemId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                };
                                foreignKeys: ({
                                    index: {
                                        name: string;
                                    };
                                    onDelete: string;
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                } | {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    onDelete?: undefined;
                                })[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            LedgerLine: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    amount: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    companyAccountId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    direction: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    revenueAccountId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    transactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    walletId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            LedgerTransaction: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    actorUserId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    description: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    externalReference: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    idempotencyKey: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    swapTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    walletId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            NfcCard: {
                                columns: {
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    serialNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    token: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    type: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Owner: {
                                columns: {
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    email: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    phone: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        unique: string[];
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Permission: {
                                columns: {
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    roleId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            ReceiptSequence: {
                                columns: {
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    lastValue: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    prefix: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            RevenueAccount: {
                                columns: {
                                    balance: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    code: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currency: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Role: {
                                columns: {
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Station: {
                                columns: {
                                    address: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    chargingCapacity: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    code: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    latitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    longitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    model: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    photo: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            SwapTransaction: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    assignedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    batteryPercentagePhotoUrl: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    bikeId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    cancelledAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    cardId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    completedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    failedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    fee: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    fullBatteryFee: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    incomingSoc: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    newBatteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    notes: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    oldBatteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    outgoingSoc: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    paymentReference: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    paymentStatus: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    swapperId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    walletBalanceAfter: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            User: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    address: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    email: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    erasedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    firstName: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    image: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    isActive: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: boolean;
                                        };
                                        nullable: boolean;
                                    };
                                    lastLoginAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    lastName: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    latitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    longitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    nationalId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    ownerId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    passwordHash: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    phone: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    roleId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    type: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    username: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Violation: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    image: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    occurredAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    offenderId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    reason: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    reporterId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    severity: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    title: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    trackId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Wallet: {
                                columns: {
                                    agentId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    balance: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currency: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    ownerId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        unique: string[];
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                        };
                        valueSet: {
                            BatteryStatus: {
                                kind: string;
                                values: string[];
                            };
                            ErasureRequestStatus: {
                                kind: string;
                                values: string[];
                            };
                            IncidentMessageKind: {
                                kind: string;
                                values: string[];
                            };
                            IncidentStatus: {
                                kind: string;
                                values: string[];
                            };
                            InventoryItemKind: {
                                kind: string;
                                values: string[];
                            };
                            InventoryMovementKind: {
                                kind: string;
                                values: string[];
                            };
                            LedgerDirection: {
                                kind: string;
                                values: string[];
                            };
                            LedgerTransactionKind: {
                                kind: string;
                                values: string[];
                            };
                            PaymentStatus: {
                                kind: string;
                                values: string[];
                            };
                            ReadingDirection: {
                                kind: string;
                                values: string[];
                            };
                            SwapStatus: {
                                kind: string;
                                values: string[];
                            };
                            UserType: {
                                kind: string;
                                values: string[];
                            };
                            ViolationSeverity: {
                                kind: string;
                                values: string[];
                            };
                            ViolationStatus: {
                                kind: string;
                                values: string[];
                            };
                        };
                    };
                    id: string;
                    kind: string;
                };
            };
            storageHash: string;
        };
        target: string;
        targetFamily: string;
    };
    readonly endContractJson: {
        _generated: {
            message: string;
            regenerate: string;
            warning: string;
        };
        capabilities: {
            postgres: {
                distinctOn: boolean;
                forKeyShare: boolean;
                forNoKeyUpdate: boolean;
                jsonAgg: boolean;
                lateral: boolean;
                limit: boolean;
                orderBy: boolean;
                returning: boolean;
            };
            sql: {
                checkConstraint: boolean;
                defaultInInsert: boolean;
                enums: boolean;
                forShare: boolean;
                forUpdate: boolean;
                insertOnConflictSkip: boolean;
                insertOnConflictTarget: boolean;
                insertOnConflictWithoutTarget: boolean;
                jsonAgg: boolean;
                jsonAggWithoutTruncation: boolean;
                lateral: boolean;
                lockNowait: boolean;
                lockOf: boolean;
                lockSkipLocked: boolean;
                outerReferencesInDerivedTables: boolean;
                returning: boolean;
                scalarList: boolean;
            };
        };
        domain: {
            namespaces: {
                public: {
                    enum: {
                        BatteryStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        ErasureRequestStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        IncidentMessageKind: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        IncidentStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        InventoryItemKind: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        InventoryMovementKind: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        LedgerDirection: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        LedgerTransactionKind: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        PaymentStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        ReadingDirection: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        SwapStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        UserType: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        ViolationSeverity: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        ViolationStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                        WarehouseStatus: {
                            codecId: string;
                            members: {
                                name: string;
                                value: string;
                            }[];
                        };
                    };
                    models: {
                        Agent: {
                            fields: {
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                email: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                phone: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                portalUser: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                topUpReceipts: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    createdAt: {
                                        column: string;
                                    };
                                    email: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    phone: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        AgentTopUpReceipt: {
                            fields: {
                                actorUserId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                agentId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                balanceAfter: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                balanceBefore: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                cashCollected: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currency: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                discountAmount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                discountCode: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                document: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                idempotencyKey: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ledgerTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                locale: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ownerId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                pricingVersion: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                receiptNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reprintCount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                riderUserId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                taxAmount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                taxRateBps: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                walletCredit: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                walletId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                agent: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                owner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderUser: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    actorUserId: {
                                        column: string;
                                    };
                                    agentId: {
                                        column: string;
                                    };
                                    balanceAfter: {
                                        column: string;
                                    };
                                    balanceBefore: {
                                        column: string;
                                    };
                                    cashCollected: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currency: {
                                        column: string;
                                    };
                                    discountAmount: {
                                        column: string;
                                    };
                                    discountCode: {
                                        column: string;
                                    };
                                    document: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    idempotencyKey: {
                                        column: string;
                                    };
                                    ledgerTransactionId: {
                                        column: string;
                                    };
                                    locale: {
                                        column: string;
                                    };
                                    ownerId: {
                                        column: string;
                                    };
                                    pricingVersion: {
                                        column: string;
                                    };
                                    receiptNumber: {
                                        column: string;
                                    };
                                    reprintCount: {
                                        column: string;
                                    };
                                    riderUserId: {
                                        column: string;
                                    };
                                    taxAmount: {
                                        column: string;
                                    };
                                    taxRateBps: {
                                        column: string;
                                    };
                                    walletCredit: {
                                        column: string;
                                    };
                                    walletId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        AuditLog: {
                            fields: {
                                action: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                actor: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                details: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                entityId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                entityType: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                swapTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                swapTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    action: {
                                        column: string;
                                    };
                                    actor: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    details: {
                                        column: string;
                                    };
                                    entityId: {
                                        column: string;
                                    };
                                    entityType: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    swapTransactionId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Battery: {
                            fields: {
                                batteryType: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                capacity: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                cycleCount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                manufacturer: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                model: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                oem: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                serialNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                soc: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                soh: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                voltage: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                bike: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                inventoryItem: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                newSwapTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                oldSwapTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                readings: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                station: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    batteryType: {
                                        column: string;
                                    };
                                    capacity: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    cycleCount: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    manufacturer: {
                                        column: string;
                                    };
                                    model: {
                                        column: string;
                                    };
                                    oem: {
                                        column: string;
                                    };
                                    serialNumber: {
                                        column: string;
                                    };
                                    soc: {
                                        column: string;
                                    };
                                    soh: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    voltage: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        BatteryReading: {
                            fields: {
                                batteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                cycleCount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                direction: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                recordedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                soc: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                soh: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                swapTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                voltage: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                battery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    batteryId: {
                                        column: string;
                                    };
                                    cycleCount: {
                                        column: string;
                                    };
                                    direction: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    recordedAt: {
                                        column: string;
                                    };
                                    soc: {
                                        column: string;
                                    };
                                    soh: {
                                        column: string;
                                    };
                                    swapTransactionId: {
                                        column: string;
                                    };
                                    voltage: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Bike: {
                            fields: {
                                chassisNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currentBatteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                image: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                model: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ownerId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                plateNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                serialNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                currentBattery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                inventoryItem: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                owner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                transactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                user: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    chassisNumber: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currentBatteryId: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    image: {
                                        column: string;
                                    };
                                    model: {
                                        column: string;
                                    };
                                    ownerId: {
                                        column: string;
                                    };
                                    plateNumber: {
                                        column: string;
                                    };
                                    serialNumber: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        CompanyAccount: {
                            fields: {
                                accountNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                balance: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                bankName: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currency: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                ledgerLines: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    accountNumber: {
                                        column: string;
                                    };
                                    balance: {
                                        column: string;
                                    };
                                    bankName: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currency: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        ErasureRequest: {
                            fields: {
                                approvedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                approvedById: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                completedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reason: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                requestedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                approvedBy: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                user: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    approvedAt: {
                                        column: string;
                                    };
                                    approvedById: {
                                        column: string;
                                    };
                                    completedAt: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    reason: {
                                        column: string;
                                    };
                                    requestedAt: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Incident: {
                            fields: {
                                batteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                damagedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                damagedById: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                dismissedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                dismissedById: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                image: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reporterId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                swapTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                trackId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                battery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                damagedBy: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                dismissedBy: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                messages: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                reporter: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                station: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    batteryId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    damagedAt: {
                                        column: string;
                                    };
                                    damagedById: {
                                        column: string;
                                    };
                                    dismissedAt: {
                                        column: string;
                                    };
                                    dismissedById: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    image: {
                                        column: string;
                                    };
                                    reporterId: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    swapTransactionId: {
                                        column: string;
                                    };
                                    trackId: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        IncidentMessage: {
                            fields: {
                                authorId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                body: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                incidentId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                            };
                            relations: {
                                author: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incident: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    authorId: {
                                        column: string;
                                    };
                                    body: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    incidentId: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        InventoryItem: {
                            fields: {
                                batteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                bikeId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                notes: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                receivedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                warehouseId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                battery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                bike: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                movements: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                warehouse: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    batteryId: {
                                        column: string;
                                    };
                                    bikeId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                    notes: {
                                        column: string;
                                    };
                                    receivedAt: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    warehouseId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        InventoryMovement: {
                            fields: {
                                actorUserId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                batteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                bikeId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                details: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                inventoryItemId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                warehouseId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                actor: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                inventoryItem: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                warehouse: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    actorUserId: {
                                        column: string;
                                    };
                                    batteryId: {
                                        column: string;
                                    };
                                    bikeId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    details: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    inventoryItemId: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                    warehouseId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        LedgerLine: {
                            fields: {
                                amount: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                companyAccountId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                direction: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                revenueAccountId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                transactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                walletId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                companyAccount: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                revenueAccount: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                transaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    amount: {
                                        column: string;
                                    };
                                    companyAccountId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    direction: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    revenueAccountId: {
                                        column: string;
                                    };
                                    transactionId: {
                                        column: string;
                                    };
                                    walletId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        LedgerTransaction: {
                            fields: {
                                actorUserId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                description: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                externalReference: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                idempotencyKey: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                swapTransactionId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                walletId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                actor: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                agentTopUpReceipt: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                lines: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapTransaction: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    actorUserId: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    description: {
                                        column: string;
                                    };
                                    externalReference: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    idempotencyKey: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                    swapTransactionId: {
                                        column: string;
                                    };
                                    walletId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        NfcCard: {
                            fields: {
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                serialNumber: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                token: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                type: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                transactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                user: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    serialNumber: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    token: {
                                        column: string;
                                    };
                                    type: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Owner: {
                            fields: {
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                email: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                phone: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                bikes: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                portalUser: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riders: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                topUpReceipts: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                wallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    createdAt: {
                                        column: string;
                                    };
                                    email: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    phone: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Permission: {
                            fields: {
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                roleId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                role: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    roleId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        ReceiptSequence: {
                            fields: {
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                lastValue: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                prefix: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {};
                            storage: {
                                fields: {
                                    id: {
                                        column: string;
                                    };
                                    lastValue: {
                                        column: string;
                                    };
                                    prefix: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        RevenueAccount: {
                            fields: {
                                balance: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                code: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currency: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                kind: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                ledgerLines: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    balance: {
                                        column: string;
                                    };
                                    code: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currency: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    kind: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Role: {
                            fields: {
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                permissions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                users: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    id: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Station: {
                            fields: {
                                address: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                chargingCapacity: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                code: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                latitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                longitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                model: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                photo: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                batteries: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                operators: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                transactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                violations: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    address: {
                                        column: string;
                                    };
                                    chargingCapacity: {
                                        column: string;
                                    };
                                    code: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    latitude: {
                                        column: string;
                                    };
                                    longitude: {
                                        column: string;
                                    };
                                    model: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    photo: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        SwapTransaction: {
                            fields: {
                                assignedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                batteryPercentagePhotoUrl: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                bikeId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                cancelledAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                cardId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                completedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                failedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                fee: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                fullBatteryFee: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                incomingSoc: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                newBatteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                notes: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                oldBatteryId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                outgoingSoc: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                paymentReference: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                paymentStatus: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                swapperId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                walletBalanceAfter: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                auditLogs: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                bike: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                card: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                newBattery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                oldBattery: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                readings: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                station: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapper: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                user: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    assignedAt: {
                                        column: string;
                                    };
                                    batteryPercentagePhotoUrl: {
                                        column: string;
                                    };
                                    bikeId: {
                                        column: string;
                                    };
                                    cancelledAt: {
                                        column: string;
                                    };
                                    cardId: {
                                        column: string;
                                    };
                                    completedAt: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    failedAt: {
                                        column: string;
                                    };
                                    fee: {
                                        column: string;
                                    };
                                    fullBatteryFee: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    incomingSoc: {
                                        column: string;
                                    };
                                    newBatteryId: {
                                        column: string;
                                    };
                                    notes: {
                                        column: string;
                                    };
                                    oldBatteryId: {
                                        column: string;
                                    };
                                    outgoingSoc: {
                                        column: string;
                                    };
                                    paymentReference: {
                                        column: string;
                                    };
                                    paymentStatus: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    swapperId: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                    walletBalanceAfter: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        User: {
                            fields: {
                                address: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                email: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                erasedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                firstName: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                image: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                isActive: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                lastLoginAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                lastName: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                latitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                longitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                nationalId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ownerId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                passwordHash: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                phone: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                roleId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                type: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                username: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                assignedBikes: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                assignedStation: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                damagedIncidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                dismissedIncidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                erasureApprovals: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                erasureRequests: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                fleetOwner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                incidentMessages: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                inventoryMovements: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                nfcCards: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                offendingViolations: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                portalAgent: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                proprietorOwner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                reportedIncidents: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                reportedViolations: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderSwaps: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderTopUpReceipts: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderWallet: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                role: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                swapsAsSwapper: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    address: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    email: {
                                        column: string;
                                    };
                                    erasedAt: {
                                        column: string;
                                    };
                                    firstName: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    image: {
                                        column: string;
                                    };
                                    isActive: {
                                        column: string;
                                    };
                                    lastLoginAt: {
                                        column: string;
                                    };
                                    lastName: {
                                        column: string;
                                    };
                                    latitude: {
                                        column: string;
                                    };
                                    longitude: {
                                        column: string;
                                    };
                                    nationalId: {
                                        column: string;
                                    };
                                    ownerId: {
                                        column: string;
                                    };
                                    passwordHash: {
                                        column: string;
                                    };
                                    phone: {
                                        column: string;
                                    };
                                    roleId: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    type: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    username: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Violation: {
                            fields: {
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                image: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                occurredAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                offenderId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reason: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                reporterId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                severity: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                stationId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                title: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                trackId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                offender: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                reporter: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                station: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    image: {
                                        column: string;
                                    };
                                    occurredAt: {
                                        column: string;
                                    };
                                    offenderId: {
                                        column: string;
                                    };
                                    reason: {
                                        column: string;
                                    };
                                    reporterId: {
                                        column: string;
                                    };
                                    severity: {
                                        column: string;
                                    };
                                    stationId: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    title: {
                                        column: string;
                                    };
                                    trackId: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Wallet: {
                            fields: {
                                agentId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                balance: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                currency: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                ownerId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                userId: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                            };
                            relations: {
                                agent: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerLines: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                ledgerTransactions: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                owner: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                riderUser: {
                                    cardinality: string;
                                    nullable: boolean;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                topUpReceipts: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    agentId: {
                                        column: string;
                                    };
                                    balance: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    currency: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    ownerId: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                    userId: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                        Warehouse: {
                            fields: {
                                address: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                code: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                createdAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                id: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                latitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                longitude: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                name: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                notes: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                phone: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                };
                                status: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                    };
                                    valueSet: {
                                        entityKind: string;
                                        entityName: string;
                                        namespaceId: string;
                                        plane: string;
                                    };
                                };
                                updatedAt: {
                                    nullable: boolean;
                                    type: {
                                        codecId: string;
                                        kind: string;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                            };
                            relations: {
                                items: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                                movements: {
                                    cardinality: string;
                                    on: {
                                        localFields: string[];
                                        targetFields: string[];
                                    };
                                    to: {
                                        model: string;
                                        namespace: string;
                                    };
                                };
                            };
                            storage: {
                                fields: {
                                    address: {
                                        column: string;
                                    };
                                    code: {
                                        column: string;
                                    };
                                    createdAt: {
                                        column: string;
                                    };
                                    id: {
                                        column: string;
                                    };
                                    latitude: {
                                        column: string;
                                    };
                                    longitude: {
                                        column: string;
                                    };
                                    name: {
                                        column: string;
                                    };
                                    notes: {
                                        column: string;
                                    };
                                    phone: {
                                        column: string;
                                    };
                                    status: {
                                        column: string;
                                    };
                                    updatedAt: {
                                        column: string;
                                    };
                                };
                                namespaceId: string;
                                table: string;
                            };
                        };
                    };
                };
            };
        };
        execution: {
            executionHash: string;
            mutations: {
                defaults: {
                    onCreate: {
                        id: string;
                        kind: string;
                        params: {
                            precision: number;
                        };
                    };
                    onUpdate: {
                        id: string;
                        kind: string;
                        params: {
                            precision: number;
                        };
                    };
                    ref: {
                        entry: string;
                        field: string;
                        namespace: string;
                    };
                }[];
            };
        };
        extensions: {};
        meta: {};
        profileHash: string;
        roots: {
            Agent: {
                model: string;
                namespace: string;
            };
            AgentTopUpReceipt: {
                model: string;
                namespace: string;
            };
            AuditLog: {
                model: string;
                namespace: string;
            };
            Battery: {
                model: string;
                namespace: string;
            };
            BatteryReading: {
                model: string;
                namespace: string;
            };
            Bike: {
                model: string;
                namespace: string;
            };
            CompanyAccount: {
                model: string;
                namespace: string;
            };
            ErasureRequest: {
                model: string;
                namespace: string;
            };
            Incident: {
                model: string;
                namespace: string;
            };
            IncidentMessage: {
                model: string;
                namespace: string;
            };
            InventoryItem: {
                model: string;
                namespace: string;
            };
            InventoryMovement: {
                model: string;
                namespace: string;
            };
            LedgerLine: {
                model: string;
                namespace: string;
            };
            LedgerTransaction: {
                model: string;
                namespace: string;
            };
            NfcCard: {
                model: string;
                namespace: string;
            };
            Owner: {
                model: string;
                namespace: string;
            };
            Permission: {
                model: string;
                namespace: string;
            };
            ReceiptSequence: {
                model: string;
                namespace: string;
            };
            RevenueAccount: {
                model: string;
                namespace: string;
            };
            Role: {
                model: string;
                namespace: string;
            };
            Station: {
                model: string;
                namespace: string;
            };
            SwapTransaction: {
                model: string;
                namespace: string;
            };
            User: {
                model: string;
                namespace: string;
            };
            Violation: {
                model: string;
                namespace: string;
            };
            Wallet: {
                model: string;
                namespace: string;
            };
            Warehouse: {
                model: string;
                namespace: string;
            };
        };
        schemaVersion: string;
        storage: {
            namespaces: {
                public: {
                    entries: {
                        table: {
                            Agent: {
                                columns: {
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    email: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    phone: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        unique: string[];
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            AgentTopUpReceipt: {
                                columns: {
                                    actorUserId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    agentId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    balanceAfter: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    balanceBefore: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    cashCollected: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currency: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    discountAmount: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    discountCode: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    document: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    idempotencyKey: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    ledgerTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    locale: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    ownerId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    pricingVersion: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    receiptNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    reprintCount: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    riderUserId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    taxAmount: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    taxRateBps: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    walletCredit: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    walletId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: ({
                                    index: {
                                        unique: string[];
                                        name?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                } | {
                                    index: {
                                        name: string;
                                        unique?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                })[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            AuditLog: {
                                columns: {
                                    action: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    actor: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    details: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    entityId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    entityType: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    swapTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            Battery: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    batteryType: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    capacity: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    cycleCount: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    manufacturer: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    model: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    oem: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    serialNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    soc: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    soh: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    voltage: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            BatteryReading: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    batteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    cycleCount: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    direction: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    recordedAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    soc: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    soh: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    swapTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    voltage: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Bike: {
                                columns: {
                                    chassisNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currentBatteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    image: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    model: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    ownerId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    plateNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    serialNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: ({
                                    index: {
                                        name: string;
                                        unique?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                } | {
                                    index: {
                                        unique: string[];
                                        name?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                })[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            CompanyAccount: {
                                columns: {
                                    accountNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    balance: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    bankName: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currency: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            ErasureRequest: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    approvedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    approvedById: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    completedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    reason: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    requestedAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            Incident: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    batteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    damagedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    damagedById: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    dismissedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    dismissedById: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    image: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    reporterId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    swapTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    trackId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            IncidentMessage: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    authorId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    body: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    incidentId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                };
                                foreignKeys: ({
                                    index: {
                                        name: string;
                                    };
                                    onDelete: string;
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                } | {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    onDelete?: undefined;
                                })[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            InventoryItem: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    batteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    bikeId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    notes: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    receivedAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    warehouseId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: ({
                                    index: {
                                        name: string;
                                        unique?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                } | {
                                    index: {
                                        unique: string[];
                                        name?: undefined;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                })[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            InventoryMovement: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    actorUserId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    batteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    bikeId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    details: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    inventoryItemId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    warehouseId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: ({
                                    index: {
                                        name: string;
                                    };
                                    onDelete: string;
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                } | {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    onDelete?: undefined;
                                })[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            LedgerLine: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    amount: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    companyAccountId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    direction: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    revenueAccountId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    transactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    walletId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            LedgerTransaction: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    actorUserId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    description: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    externalReference: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    idempotencyKey: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    swapTransactionId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    walletId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            NfcCard: {
                                columns: {
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    serialNumber: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    token: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    type: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Owner: {
                                columns: {
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    email: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    phone: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        unique: string[];
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Permission: {
                                columns: {
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    roleId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            ReceiptSequence: {
                                columns: {
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    lastValue: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    prefix: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            RevenueAccount: {
                                columns: {
                                    balance: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    code: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currency: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    kind: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Role: {
                                columns: {
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Station: {
                                columns: {
                                    address: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    chargingCapacity: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: number;
                                        };
                                        nullable: boolean;
                                    };
                                    code: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    latitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    longitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    model: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    photo: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            SwapTransaction: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    assignedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    batteryPercentagePhotoUrl: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    bikeId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    cancelledAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    cardId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    completedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    failedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    fee: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    fullBatteryFee: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    incomingSoc: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    newBatteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    notes: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    oldBatteryId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    outgoingSoc: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    paymentReference: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    paymentStatus: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    swapperId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    walletBalanceAfter: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: never[];
                            };
                            User: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    address: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    email: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    erasedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    firstName: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    image: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    isActive: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: boolean;
                                        };
                                        nullable: boolean;
                                    };
                                    lastLoginAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    lastName: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    latitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    longitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    nationalId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    ownerId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    passwordHash: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    phone: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    roleId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    type: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    username: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Violation: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    image: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    occurredAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    offenderId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    reason: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    reporterId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    severity: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    stationId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    title: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    trackId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        name: string;
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: {
                                    columns: string[];
                                    name: string;
                                    prefix: string;
                                    unique: boolean;
                                }[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Wallet: {
                                columns: {
                                    agentId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    balance: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                            scale: number;
                                        };
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    currency: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    ownerId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    userId: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                };
                                foreignKeys: {
                                    index: {
                                        unique: string[];
                                    };
                                    source: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                    target: {
                                        columns: string[];
                                        namespaceId: string;
                                        tableName: string;
                                    };
                                }[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                            Warehouse: {
                                checks: {
                                    expression: string;
                                    name: string;
                                    prefix: string;
                                }[];
                                columns: {
                                    address: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    code: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    createdAt: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                    id: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            expression: string;
                                            kind: string;
                                        };
                                        nullable: boolean;
                                    };
                                    latitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    longitude: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    name: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    notes: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    phone: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                    };
                                    status: {
                                        codecId: string;
                                        dataType: string;
                                        default: {
                                            kind: string;
                                            value: string;
                                        };
                                        nullable: boolean;
                                        valueSet: {
                                            entityKind: string;
                                            entityName: string;
                                            namespaceId: string;
                                            plane: string;
                                        };
                                    };
                                    updatedAt: {
                                        codecId: string;
                                        dataType: string;
                                        nullable: boolean;
                                        typeParams: {
                                            precision: number;
                                        };
                                    };
                                };
                                foreignKeys: never[];
                                indexes: never[];
                                primaryKey: {
                                    columns: string[];
                                };
                                uniques: {
                                    columns: string[];
                                }[];
                            };
                        };
                        valueSet: {
                            BatteryStatus: {
                                kind: string;
                                values: string[];
                            };
                            ErasureRequestStatus: {
                                kind: string;
                                values: string[];
                            };
                            IncidentMessageKind: {
                                kind: string;
                                values: string[];
                            };
                            IncidentStatus: {
                                kind: string;
                                values: string[];
                            };
                            InventoryItemKind: {
                                kind: string;
                                values: string[];
                            };
                            InventoryMovementKind: {
                                kind: string;
                                values: string[];
                            };
                            LedgerDirection: {
                                kind: string;
                                values: string[];
                            };
                            LedgerTransactionKind: {
                                kind: string;
                                values: string[];
                            };
                            PaymentStatus: {
                                kind: string;
                                values: string[];
                            };
                            ReadingDirection: {
                                kind: string;
                                values: string[];
                            };
                            SwapStatus: {
                                kind: string;
                                values: string[];
                            };
                            UserType: {
                                kind: string;
                                values: string[];
                            };
                            ViolationSeverity: {
                                kind: string;
                                values: string[];
                            };
                            ViolationStatus: {
                                kind: string;
                                values: string[];
                            };
                            WarehouseStatus: {
                                kind: string;
                                values: string[];
                            };
                        };
                    };
                    id: string;
                    kind: string;
                };
            };
            storageHash: string;
        };
        target: string;
        targetFamily: string;
    };
    get operations(): Array<Promise<SqlMigrationPlanOperation<PostgresPlanTargetDetails>>>;
}
