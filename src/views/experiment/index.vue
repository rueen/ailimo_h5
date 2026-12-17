<template>
  <app-layout>
    <div class="experiment-page page-content">
      <page-title title="实验代操作" @back="router.back()" />
      
      <!-- 查看收费标准入口 -->
      <div class="price-link-section">
        <div class="price-link-section-text" @click="viewPrice">
          <span>查看收费标准</span>
          <van-icon name="arrow" />
        </div>
      </div>
      
      <van-form @submit="handleSubmit" ref="formRef">
        <van-cell-group>
          <!-- 操作内容 -->
          <universal-picker
            v-model="formData.operation_content_id"
            :columns="operationContentOptions"
            label="操作内容"
            placeholder="请选择操作内容"
            required
            :rules="[{ required: true, message: '请选择操作内容' }]"
            @change="onOperationContentChange"
          />
          
          <!-- 动物类型 -->
          <universal-picker
            v-model="formData.animal_type_id"
            :columns="animalTypeOptions"
            label="动物类型"
            placeholder="请选择动物类型"
            required
            :rules="[{ required: true, message: '请选择动物类型' }]"
            @change="onAnimalTypeChange"
          />
          
          <!-- 动物数量 -->
          <van-field
            v-model="formData.quantity"
            type="number"
            label="动物数量"
            placeholder="请输入动物数量"
            required
            :rules="quantityRules"
          />
          
          <!-- 备注 -->
          <van-field
            v-model="formData.remark"
            type="textarea"
            label="备注"
            placeholder="备注(选填)"
            rows="3"
            maxlength="200"
            show-word-limit
          />
          
          <!-- 时间选择 -->
          <div class="time-picker-section">
            <date-time-slot-picker
              v-model="dateTimeValue"
              :advance-days="advanceDays"
              :show-remaining="false"
              :multiple="true"
              :fetch-slots="fetchTimeSlots"
            />
          </div>
        </van-cell-group>

        <div v-if="formData.operation_content_id && formData.animal_type_id" class="price-summary">
          <template v-if="!canQuote">
            <div class="price-empty">填写动物数量后自动计算费用</div>
          </template>
          <template v-else-if="quote">
            <div class="price-line">
              <span>操作费</span>
              <span>{{ formatMoney(quote.calculated_amount, '询价') }}</span>
            </div>
            <div v-if="quote.priced" class="price-line">
              <span>
                {{ formatMoney(quote.unit_price) }} × {{ quote.billable_quantity }}
                <template v-if="Number(quote.billable_quantity) !== Number(quote.quantity)">
                  （按最低 {{ quote.billable_quantity }} 只）
                </template>
              </span>
              <span :class="{ 'line-through': hasDiscount(quote.discount_rate) }">
                {{ formatMoney(quote.original_amount) }}
              </span>
            </div>
            <div v-else class="price-empty">{{ quote.hint || '操作费询价，请咨询客服' }}</div>
            <div v-if="hasDiscount(quote.discount_rate)" class="price-line">
              <span>折扣</span>
              <span class="discount-text">{{ formatDiscount(quote.discount_rate) }}</span>
            </div>
            <div v-if="quote.price_note" class="price-tip">{{ quote.price_note }}</div>
            <div v-for="line in quote.overtime_detail || []" :key="line.slot" class="overtime-item">
              <div class="overtime-head">
                <span class="overtime-slot">{{ line.date }} {{ line.start }}-{{ line.end }}</span>
                <span v-if="line.day_type_text" class="overtime-day">{{ line.day_type_text }}</span>
              </div>
              <div class="price-line">
                <span class="overtime-formula">{{ line.unpriced ? (line.hint || '询价') : (line.formula || '不计') }}</span>
                <span>{{ line.unpriced ? '询价' : formatMoney(line.amount) }}</span>
              </div>
            </div>
            <div class="price-line">
              <span>加班费</span>
              <span>{{ formatMoney(quote.overtime_calculated, quote.overtime_hint || '询价') }}</span>
            </div>
            <div class="price-line price-total">
              <span>预计金额</span>
              <span class="total-amount">{{ formatMoney(quote.amount, '询价') }}</span>
            </div>
            <div class="price-tip">{{ priceTip }}</div>
          </template>
          <template v-else-if="quoteError">
            <div class="price-empty price-error">
              <span>费用计算失败{{ quoteError === true ? '' : `：${quoteError}` }}</span>
              <span class="retry-btn" @click="refreshQuote">重试</span>
            </div>
          </template>
          <template v-else>
            <div class="price-empty"><van-loading size="16px">计算中...</van-loading></div>
          </template>
        </div>
        
        <!-- 提交按钮 -->
        <div class="submit-section">
          <van-button
            round
            block
            type="primary"
            native-type="submit"
            :loading="submitting"
          >
            提交预约
          </van-button>
        </div>
      </van-form>
    </div>
  </app-layout>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showSuccessToast, showDialog } from 'vant'
import AppLayout from '@/components/layout/AppLayout.vue'
import UniversalPicker from '@/components/common/UniversalPicker.vue'
import DateTimeSlotPicker from '@/components/common/DateTimeSlotPicker.vue'
import { getExperimentTimeSlots, createExperimentOrder, quoteExperimentOrder } from '@/api/experiment'
import { getAnimalTypes, getOperationContents } from '@/api/common'
import { useConfigStore } from '@/stores/config'
import PageTitle from '@/components/common/PageTitle.vue'
import { flattenTimeSlots, formatSlotsForConfirm } from '@/utils/timeSlot'
import { formatMoney, formatDiscount, hasDiscount, isBlankValue } from '@/utils/price'

const router = useRouter()
const configStore = useConfigStore()
const formRef = ref(null)

/**
 * 表单数据
 */
const formData = ref({
  operation_content_id: null,
  animal_type_id: null,
  quantity: '',
  remark: ''
})

/**
 * 日期时间选择器的值 { "2026-01-10": [slot1, slot2], "2026-01-11": [slot3] }
 */
const dateTimeValue = ref({})

/**
 * 操作内容选项
 */
const operationContentOptions = ref([])

/**
 * 动物类型选项
 */
const animalTypeOptions = ref([])

/**
 * 所有时间段列表（预设的时间段配置）
 */
const allTimeSlots = ref([])

/**
 * 提交状态
 */
const submitting = ref(false)

/**
 * 提前预约天数（从全局配置获取）
 */
const advanceDays = computed(() => {
  return configStore.advanceDays.experiment_advance_days || 7
})

/**
 * 数量校验规则
 */
const quantityRules = [
  { required: true, message: '请输入动物数量' },
  { 
    validator: (val) => {
      if (!val || val <= 0) {
        return '数量必须大于0'
      }
      return true
    }
  }
]

const quote = ref(null)
const quoteError = ref(false)

/**
 * 已有预计金额时不再解释询价规则
 * @returns {string}
 */
const priceTip = computed(() => {
  const tail = '最终金额以订单详情为准。'
  if (isBlankValue(quote.value?.amount)) return `操作费未定价时合计为询价。${tail}`
  return tail
})
let quoteTimer = null
let quoteSeq = 0

/**
 * 数量是 1-99999 的整数时才询价
 * @returns {boolean}
 */
const canQuote = computed(() => {
  const quantity = Number(formData.value.quantity)
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 99999
})

/**
 * 请求报价。操作费未定价时合计为询价，加班费仍单独展示。
 */
function refreshQuote() {
  clearTimeout(quoteTimer)
  quote.value = null
  quoteError.value = false
  const seq = ++quoteSeq
  if (!formData.value.operation_content_id || !formData.value.animal_type_id || !canQuote.value) return

  quoteTimer = setTimeout(async () => {
    try {
      const result = await quoteExperimentOrder({
        operation_content_id: formData.value.operation_content_id,
        animal_type_id: formData.value.animal_type_id,
        quantity: Number(formData.value.quantity),
        time_slots: flattenTimeSlots(dateTimeValue.value)
      })
      if (seq === quoteSeq) quote.value = result
    } catch (error) {
      console.error('获取费用预估失败:', error)
      if (seq === quoteSeq) quoteError.value = error?.message || true
    }
  }, 300)
}

watch(
  () => [
    formData.value.operation_content_id,
    formData.value.animal_type_id,
    formData.value.quantity,
    JSON.stringify(dateTimeValue.value)
  ],
  refreshQuote
)

/**
 * 确认弹窗中的费用说明
 * @returns {string}
 */
function getPriceConfirmText() {
  if (!quote.value) return '费用：以订单详情为准'
  const operationText = quote.value.priced
    ? `操作费：${formatMoney(quote.value.calculated_amount)}${hasDiscount(quote.value.discount_rate) ? `（${formatDiscount(quote.value.discount_rate)}）` : ''}`
    : '操作费：询价（请咨询客服）'
  const overtimeText = `加班费：${formatMoney(quote.value.overtime_calculated, quote.value.overtime_hint || '询价')}`
  const totalText = `预计金额：${formatMoney(quote.value.amount, '询价')}`
  return `${operationText}\n${overtimeText}\n${totalText}`
}

/**
 * 初始化数据
 */
onMounted(async () => {
  await Promise.all([
    loadOperationContents(),
    loadAnimalTypes(),
    timeSlotsReady,
    configStore.loadAdvanceDays()
  ])
})

/**
 * 加载操作内容列表
 */
async function loadOperationContents() {
  try {
    const data = await getOperationContents()
    operationContentOptions.value = (data || []).map(item => ({
      text: item.name,
      value: item.id
    }))
  } catch (error) {
    console.error('加载操作内容失败:', error)
    showToast('加载操作内容失败')
  }
}

/**
 * 加载动物类型列表
 */
async function loadAnimalTypes() {
  try {
    const data = await getAnimalTypes()
    animalTypeOptions.value = (data || []).map(item => ({
      text: item.name,
      value: item.id
    }))
  } catch (error) {
    console.error('加载动物类型失败:', error)
    showToast('加载动物类型失败')
  }
}

/**
 * 加载时间段列表（预设的时间段配置）
 */
async function loadTimeSlots() {
  try {
    const data = await getExperimentTimeSlots()
    allTimeSlots.value = data || []
  } catch (error) {
    console.error('加载时间段失败:', error)
    showToast('加载时间段失败')
  }
}

/**
 * 预设时间段请求。
 * 日期组件挂载后会立刻取今天的时间段，而这份列表要等接口返回。
 * 在页面初始化时就发起，并让取数函数等待它，避免首次进入读到空列表。
 */
const timeSlotsReady = loadTimeSlots()

/**
 * 操作内容改变事件
 */
function onOperationContentChange({ selectedOption }) {
  // 清空时间选择
  resetDateTime()
}

/**
 * 动物类型改变事件
 */
function onAnimalTypeChange({ selectedOption }) {
  // 清空时间选择
  resetDateTime()
}

/**
 * 获取时间段数据（供DateTimeSlotPicker组件调用）
 * @param {string} date - 日期（实验代操作不需要查询可用时间段，直接返回预设的时间段）
 */
async function fetchTimeSlots(date) {
  // 实验代操作的时间段是预设的，所有时间段都可用。
  // 首次进入时日期组件会立刻调用这里，必须等预设列表加载完再返回。
  await timeSlotsReady
  return allTimeSlots.value.map(slot => ({
    ...slot,
    available: true,
    remaining: 1 // 设置为1表示可用（虽然showRemaining为false不显示）
  }))
}

/**
 * 重置日期时间选择
 */
function resetDateTime() {
  dateTimeValue.value = {}
}

/**
 * 查看收费标准
 */
function viewPrice() {
  router.push('/price')
}

/**
 * 提交表单
 */
async function handleSubmit() {
  try {
    // 表单验证
    await formRef.value?.validate()
    
    // 验证操作内容
    if (!formData.value.operation_content_id) {
      showToast('请选择操作内容')
      return
    }
    
    // 验证动物类型
    if (!formData.value.animal_type_id) {
      showToast('请选择动物类型')
      return
    }
    
    // 验证是否选择了日期和时间段
    const selectedDates = Object.keys(dateTimeValue.value)
    if (selectedDates.length === 0) {
      showToast('请至少选择一个日期和时间段')
      return
    }

    // 验证每个日期都有时间段
    let hasEmptySlots = false
    selectedDates.forEach(date => {
      if (!dateTimeValue.value[date] || dateTimeValue.value[date].length === 0) {
        hasEmptySlots = true
      }
    })
    
    if (hasEmptySlots) {
      showToast('请为每个日期选择至少一个时间段')
      return
    }
    
    // 二次确认
    const confirmMessage = `确认预约 ${formData.value.quantity} 只动物的实验代操作吗？\n\n预约信息：\n${formatSlotsForConfirm(dateTimeValue.value)}\n\n${getPriceConfirmText()}`
    
    await showDialog({
      title: '确认提交',
      message: confirmMessage,
      confirmButtonText: '确认提交',
      cancelButtonText: '取消',
      messageAlign: 'left'
    })
    
    submitting.value = true
    
    // 组装提交数据
    const submitData = {
      operation_content_id: formData.value.operation_content_id,
      animal_type_id: formData.value.animal_type_id,
      quantity: Number(formData.value.quantity),
      time_slots: flattenTimeSlots(dateTimeValue.value),
      remark: formData.value.remark
    }
    
    // 提交订单
    await createExperimentOrder(submitData)
    
    showSuccessToast('提交成功，请等待审核')
    
    // 延迟返回,让用户看到成功提示
    setTimeout(() => {
      router.back()
    }, 1500)
  } catch (error) {
    if (error !== 'cancel') {
      console.error('提交失败:', error)
      showToast(error.message || '提交失败')
    }
  } finally {
    submitting.value = false
  }
}
</script>

<style lang="less" scoped>
.experiment-page {
  padding-top: @padding-md;

  .time-picker-section {
    margin: @padding-lg 0;
    padding: @padding-md;
    background-color: var(--bg-color-white);
    border-radius: @border-radius-md;
  }

  .price-summary {
    margin: @padding-md 0;
    padding: @padding-md;
    background-color: var(--bg-color-white);
    border-radius: @border-radius-md;
    font-size: @font-size-md;
    color: var(--text-color-2);

    .price-line {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: @padding-sm;
      line-height: 28px;

      > span:first-child {
        min-width: 0;
      }

      > span:last-child {
        flex-shrink: 0;
        white-space: nowrap;
        text-align: right;
      }
    }

    .overtime-item {
      margin-top: 6px;
      padding-top: 6px;
      border-top: 1px dashed var(--border-color);
    }

    .overtime-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      line-height: 20px;
      font-size: @font-size-sm;
      color: var(--text-color-3);
    }

    .overtime-slot {
      min-width: 0;
    }

    .overtime-day {
      flex-shrink: 0;
      white-space: nowrap;
    }

    .overtime-formula {
      font-size: @font-size-sm;
      color: var(--text-color-3);
    }

    .line-through {
      text-decoration: line-through;
      color: var(--text-color-3);
    }

    .discount-text {
      color: @danger-color;
    }

    .price-total {
      margin-top: @padding-xs;
      padding-top: @padding-xs;
      border-top: 1px solid var(--border-color);
      color: var(--text-color);
      font-weight: 500;
    }

    .total-amount {
      font-size: @font-size-xl;
      font-weight: 600;
      color: @danger-color;
    }

    .price-tip,
    .price-empty {
      font-size: @font-size-sm;
      color: var(--text-color-3);
    }

    .price-error {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: @padding-sm;
      color: @danger-color;
    }

    .retry-btn {
      flex-shrink: 0;
      color: var(--primary-color);
    }
  }
  
  .submit-section {
    margin-top: @padding-xl;
    padding: 0 @padding-md;
  }
  
  :deep(.van-cell-group) {
    margin-bottom: @padding-md;
  }
}
</style>
