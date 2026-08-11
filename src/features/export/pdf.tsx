/* oxlint-disable react/only-export-components */
import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from '@react-pdf/renderer'
import type {
  QuoteAllocation,
  QuoteDocument,
  QuotePhase,
} from '../../domain/types'
import { downloadBlob, sanitizeFileName } from './download'

export const PDF_CJK_FONT_LIMITATION =
  '生成中文 PDF 必须注入可跨域访问的中文字体 URL；@react-pdf/renderer 的内置字体不支持中文。'

export interface QuotePdfFontConfig {
  family: string
  regularUrl: string
  boldUrl?: string
}

export interface QuotePdfOptions {
  brandName?: string
  logoUrl?: string
  font?: QuotePdfFontConfig
}

export interface QuotePdfDocumentProps extends QuotePdfOptions {
  quote: QuoteDocument
  allocation: QuoteAllocation
  fontFamily?: string
}

const registeredFonts = new Set<string>()

export function registerQuotePdfFont(
  config: QuotePdfFontConfig,
): string {
  const key = [
    config.family,
    config.regularUrl,
    config.boldUrl ?? '',
  ].join('|')
  if (!registeredFonts.has(key)) {
    Font.register({
      family: config.family,
      fonts: [
        {
          src: config.regularUrl,
          fontWeight: 400,
        },
        ...(config.boldUrl
          ? [
              {
                src: config.boldUrl,
                fontWeight: 700 as const,
              },
            ]
          : []),
      ],
    })
    registeredFonts.add(key)
  }
  return config.family
}

function createStyles(fontFamily: string) {
  return StyleSheet.create({
    page: {
      paddingTop: 34,
      paddingHorizontal: 36,
      paddingBottom: 42,
      fontFamily,
      fontSize: 9,
      color: '#172033',
      backgroundColor: '#FFFFFF',
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      paddingBottom: 18,
      borderBottomWidth: 1.5,
      borderBottomColor: '#167B62',
    },
    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    logo: {
      width: 38,
      height: 38,
      objectFit: 'contain',
    },
    brandName: {
      fontSize: 15,
      fontWeight: 700,
      color: '#12654F',
    },
    title: {
      fontSize: 22,
      fontWeight: 700,
      color: '#172033',
      textAlign: 'right',
    },
    quoteNumber: {
      marginTop: 5,
      fontSize: 8,
      color: '#667085',
      textAlign: 'right',
    },
    metadata: {
      marginTop: 16,
      flexDirection: 'row',
      flexWrap: 'wrap',
      borderWidth: 1,
      borderColor: '#D8DFE8',
    },
    metadataCell: {
      width: '50%',
      flexDirection: 'row',
      paddingVertical: 7,
      paddingHorizontal: 9,
      borderBottomWidth: 1,
      borderBottomColor: '#E7EBF0',
    },
    metadataLabel: {
      width: 58,
      color: '#667085',
    },
    metadataValue: {
      flex: 1,
      fontWeight: 700,
    },
    table: {
      marginTop: 18,
      borderWidth: 1,
      borderColor: '#D8DFE8',
      borderBottomWidth: 0,
    },
    row: {
      flexDirection: 'row',
      minHeight: 24,
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: '#D8DFE8',
    },
    headerRow: {
      backgroundColor: '#EEF6F3',
      fontWeight: 700,
      color: '#12654F',
    },
    categoryRow: {
      backgroundColor: '#F7F9FB',
      fontWeight: 700,
    },
    cell: {
      paddingVertical: 6,
      paddingHorizontal: 5,
    },
    numberCell: {
      width: '7%',
      textAlign: 'center',
    },
    phaseCell: {
      width: '10%',
    },
    descriptionCell: {
      width: '35%',
    },
    percentCell: {
      width: '12%',
      textAlign: 'right',
    },
    amountCell: {
      width: '18%',
      textAlign: 'right',
    },
    itemIndent: {
      paddingLeft: 14,
      color: '#475467',
    },
    totals: {
      marginTop: 14,
      marginLeft: 'auto',
      width: 245,
      borderTopWidth: 1,
      borderTopColor: '#D8DFE8',
    },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 5,
      borderBottomWidth: 1,
      borderBottomColor: '#E7EBF0',
    },
    grandTotal: {
      fontSize: 13,
      fontWeight: 700,
      color: '#12654F',
      paddingTop: 8,
    },
    notes: {
      marginTop: 20,
      padding: 10,
      backgroundColor: '#F7F9FB',
      color: '#475467',
      lineHeight: 1.45,
    },
    footer: {
      position: 'absolute',
      left: 36,
      right: 36,
      bottom: 22,
      flexDirection: 'row',
      justifyContent: 'space-between',
      color: '#98A2B3',
      fontSize: 7,
    },
  })
}

const phaseLabels: Record<QuotePhase, string> = {
  early: '前期',
  middle: '中期',
  late: '后期',
}

function yuan(cents: number): string {
  return `¥ ${(cents / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function percentage(basisPoints: number): string {
  return `${(basisPoints / 100).toFixed(2)}%`
}

function MetadataCell({
  label,
  value,
  styles,
}: {
  label: string
  value: string
  styles: ReturnType<typeof createStyles>
}) {
  return (
    <View style={styles.metadataCell}>
      <Text style={styles.metadataLabel}>{label}</Text>
      <Text style={styles.metadataValue}>{value || '-'}</Text>
    </View>
  )
}

export function QuotePdfDocument({
  quote,
  allocation,
  brandName = '好蛙',
  logoUrl,
  font,
  fontFamily,
}: QuotePdfDocumentProps) {
  let resolvedFontFamily: string
  if (fontFamily) {
    resolvedFontFamily = fontFamily
  } else if (font) {
    resolvedFontFamily = registerQuotePdfFont(font)
  } else {
    throw new Error(PDF_CJK_FONT_LIMITATION)
  }
  const styles = createStyles(resolvedFontFamily)
  const categoriesById = new Map(
    quote.categories.map((category) => [category.id, category]),
  )
  let sequence = 1

  return (
    <Document
      title={quote.metadata.projectName || '报价单'}
      author={brandName}
      subject={quote.metadata.quoteNumber}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.brand}>
            {logoUrl ? <Image src={logoUrl} style={styles.logo} /> : null}
            <Text style={styles.brandName}>{brandName}</Text>
          </View>
          <View>
            <Text style={styles.title}>报价单</Text>
            <Text style={styles.quoteNumber}>
              {quote.metadata.quoteNumber}
            </Text>
          </View>
        </View>

        <View style={styles.metadata}>
          <MetadataCell
            label="项目"
            value={quote.metadata.projectName}
            styles={styles}
          />
          <MetadataCell
            label="客户"
            value={quote.metadata.customerName}
            styles={styles}
          />
          <MetadataCell
            label="报价日期"
            value={quote.metadata.quoteDate}
            styles={styles}
          />
          <MetadataCell
            label="有效期至"
            value={quote.metadata.validUntil}
            styles={styles}
          />
        </View>

        <View style={styles.table}>
          <View style={[styles.row, styles.headerRow]} fixed>
            <Text style={[styles.cell, styles.numberCell]}>序号</Text>
            <Text style={[styles.cell, styles.phaseCell]}>阶段</Text>
            <Text style={[styles.cell, styles.descriptionCell]}>服务内容</Text>
            <Text style={[styles.cell, styles.percentCell]}>占比</Text>
            <Text style={[styles.cell, styles.amountCell]}>不含税</Text>
            <Text style={[styles.cell, styles.amountCell]}>含税</Text>
          </View>

          {allocation.categories.map((allocatedCategory) => {
            const category = categoriesById.get(
              allocatedCategory.categoryId,
            )
            if (!category) return null
            const itemsById = new Map(
              category.items.map((item) => [item.id, item]),
            )

            return (
              <View key={allocatedCategory.categoryId} wrap={false}>
                <View
                  style={[styles.row, styles.categoryRow]}
                  wrap={false}
                >
                  <Text style={[styles.cell, styles.numberCell]} />
                  <Text style={[styles.cell, styles.phaseCell]}>
                    {phaseLabels[category.phase]}
                  </Text>
                  <Text style={[styles.cell, styles.descriptionCell]}>
                    {category.name}
                  </Text>
                  <Text style={[styles.cell, styles.percentCell]}>
                    {percentage(allocatedCategory.percentageBps)}
                  </Text>
                  <Text style={[styles.cell, styles.amountCell]}>
                    {yuan(allocatedCategory.preTaxCents)}
                  </Text>
                  <Text style={[styles.cell, styles.amountCell]}>
                    {yuan(allocatedCategory.inclusiveCents)}
                  </Text>
                </View>

                {allocatedCategory.items.map((allocatedItem) => {
                  const currentSequence = sequence
                  sequence += 1
                  return (
                    <View
                      key={allocatedItem.itemId}
                      style={styles.row}
                      wrap={false}
                    >
                      <Text style={[styles.cell, styles.numberCell]}>
                        {currentSequence}
                      </Text>
                      <Text style={[styles.cell, styles.phaseCell]} />
                      <Text
                        style={[
                          styles.cell,
                          styles.descriptionCell,
                          styles.itemIndent,
                        ]}
                      >
                        {itemsById.get(allocatedItem.itemId)?.name ??
                          allocatedItem.itemId}
                      </Text>
                      <Text style={[styles.cell, styles.percentCell]} />
                      <Text style={[styles.cell, styles.amountCell]}>
                        {yuan(allocatedItem.preTaxCents)}
                      </Text>
                      <Text style={[styles.cell, styles.amountCell]}>
                        {yuan(allocatedItem.inclusiveCents)}
                      </Text>
                    </View>
                  )
                })}
              </View>
            )
          })}
        </View>

        <View style={styles.totals} wrap={false}>
          <View style={styles.totalRow}>
            <Text>不含税小计</Text>
            <Text>{yuan(allocation.preTaxTotalCents)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>税额（{(quote.taxRateBps / 100).toFixed(2)}%）</Text>
            <Text>{yuan(allocation.taxTotalCents)}</Text>
          </View>
          <View style={[styles.totalRow, styles.grandTotal]}>
            <Text>含税总价</Text>
            <Text>{yuan(allocation.inclusiveTotalCents)}</Text>
          </View>
        </View>

        {quote.metadata.notes ? (
          <View style={styles.notes} wrap={false}>
            <Text>备注：{quote.metadata.notes}</Text>
          </View>
        ) : null}

        <View style={styles.footer} fixed>
          <Text>
            {brandName} · {quote.metadata.quoteNumber}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `${pageNumber} / ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  )
}

export async function createQuotePdfBlob(
  quote: QuoteDocument,
  allocation: QuoteAllocation,
  options: QuotePdfOptions = {},
): Promise<Blob> {
  if (!options.font) {
    throw new Error(PDF_CJK_FONT_LIMITATION)
  }
  const fontFamily = registerQuotePdfFont(options.font)
  return pdf(
    <QuotePdfDocument
      quote={quote}
      allocation={allocation}
      brandName={options.brandName}
      logoUrl={options.logoUrl}
      fontFamily={fontFamily}
    />,
  ).toBlob()
}

export async function downloadQuotePdf(
  quote: QuoteDocument,
  allocation: QuoteAllocation,
  options?: QuotePdfOptions,
): Promise<void> {
  const project =
    quote.metadata.projectName || quote.metadata.quoteNumber || 'quote'
  downloadBlob(
    await createQuotePdfBlob(quote, allocation, options),
    `${sanitizeFileName(project)}_${quote.metadata.quoteDate}.pdf`,
  )
}
