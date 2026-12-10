<template>
  <app-layout>
    <div class="equipment-page page-content">
      <page-title title="设备预约" @back="router.back()" />
      
      <!-- 查看收费标准入口 -->
      <div class="price-link-section">
        <div class="price-link-section-text" @click="viewPrice">
          <span>查看收费标准</span>
          <van-icon name="arrow" />
        </div>
      </div>
      
      <van-form @submit="handleSubmit">
        <van-cell-group>
          <!-- 设备选择 -->
          <universal-picker
            v-model="form.equipment_id"
            :columns="equipmentColumns"
            label="设备"
            placeholder="请选择设备"
            required
            @change="onEquipmentChange"
          />
          <div class="equipment-detail-btn" @click="viewEquipmentDetail">
            <span>查看设备详情</span>
            <van-icon name="arrow" class="service-arrow" />
          </div>

          <!-- 单价 -->
          <van-cell v-if="selectedEquipment" title="单价">
            <template #value>
              <span class="unit-price">{{ formatEquipmentPrice(selectedEquipment.price) }}</span>
              <van-tag
                v-if="hasDiscount(userDiscount) && !isBlankValue(selectedEquipment.price)"
                type="danger"
                plain
                class="discount-tag"
              >
                您享{{ formatDiscount(userDiscount) }}
              </van-tag>
            </template>
          </van-cell>

          <!-- 备注 -->
          <van-field
            v-model="form.remark"
            label="备注"
            type="textarea"
            placeholder="请输入备注信息（选填）"
            rows="3"
            maxlength="200"
            show-word-limit
          />

          <!-- 时间选择 -->
          <div v-if="form.equipment_id" class="time-picker-section">
            <date-time-slot-picker
              v-model="dateTimeValue"
              :advance-days="advanceDays"
              :show-remaining="true"
              :multiple="true"
              :fetch-slots="fetchTimeSlots"
            />
          </div>
        </van-cell-group>

        <!-- 费用预估 -->
        <div v-if="selectedEquipment" class="price-summary">
          <template v-if="isBlankValue(selectedEquipment.price)">
            <div class="price-empty">该设备暂未标价，费用请咨询客服</div>
          </template>
          <template v-else-if="selectedSlotCount === 0">
            <div class="price-empty">选择预约时间段后自动计算费用</div>
          </template>
          <template v-else-if="quote && quote.priced">
            <div class="price-line">
              <span>{{ formatMoney(quote.unit_price) }} × {{ quote.slot_count }} 个时间段</span>
              <span :class="{ 'line-through': hasDiscount(quote.discount_rate) }">
                {{ formatMoney(quote.original_amount) }}
              </span>
            </div>
            <div v-if="hasDiscount(quote.discount_rate)" class="price-line">
              <span>折扣</span>
              <span class="discount-text">{{ formatDiscount(quote.discount_rate) }}</span>
            </div>
            <div class="price-line price-total">
              <span>预计金额</span>
              <span class="total-amount">{{ formatMoney(quote.calculated_amount) }}</span>
            </div>
            <div class="price-tip">最终金额以订单详情为准</div>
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
import PageTitle from '@/components/common/PageTitle.vue'
import UniversalPicker from '@/components/common/UniversalPicker.vue'
import DateTimeSlotPicker from '@/components/common/DateTimeSlotPicker.vue'
import { getEquipmentList, getEquipmentAvailableSlots, createEquipmentOrder, quoteEquipmentOrder } from '@/api/equipment'
import { useConfigStore } from '@/stores/config'
import { flattenTimeSlots, formatSlotsForConfirm } from '@/utils/timeSlot'
import { formatMoney, formatDiscount, formatEquipmentPrice, hasDiscount, isBlankValue } from '@/utils/price'

const router = useRouter()
const configStore = useConfigStore()

/**
 * 表单数据
 */
const form = ref({
  equipment_id: null,
  remark: ''
})

/**
 * 日期时间选择器的值 { "2026-01-10": [slot1, slot2], "2026-01-11": [slot3] }
 */
const dateTimeValue = ref({})

/**
 * 设备列表
 */
const equipmentList = ref([])

/**
 * 提前预约天数（从全局配置获取）
 */
const advanceDays = computed(() => {
  return configStore.advanceDays.equipment_advance_days || 7
})

/**
 * 提交状态
 */
const submitting = ref(false)

/**
 * 设备选择器列的数据
 */
const equipmentColumns = computed(() => {
  return equipmentList.value.map(item => ({
    text: item.name,
    value: item.id,
    details: item.details
  }))
})

/**
 * 当前选中的设备
 */
const selectedEquipment = computed(() => {
  return equipmentList.value.find(item => item.id === form.value.equipment_id) || null
})

/**
 * 当前选择的时间段（扁平化）
 */
const selectedSlots = computed(() => flattenTimeSlots(dateTimeValue.value))
const selectedSlotCount = computed(() => selectedSlots.value.length)

// ========== 费用预估 ==========

/**
 * 报价结果（由服务端按当前用户折扣计算）
 */
const quote = ref(null)
/**
 * 当前用户的设备预约折扣（来自报价结果，报价刷新期间保持不变，避免闪烁）
 */
const userDiscount = ref(null)
/**
 * 报价失败信息（false 表示无错误）
 */
const quoteError = ref(false)
let quoteTimer = null
let quoteSeq = 0

/**
 * 请求报价（防抖，并丢弃过期响应）
 */
function refreshQuote() {
  clearTimeout(quoteTimer)
  quote.value = null
  quoteError.value = false
  // 使进行中的旧请求失效
  const seq = ++quoteSeq
  if (!form.value.equipment_id) return

  quoteTimer = setTimeout(async () => {
    try {
      const result = await quoteEquipmentOrder({
        equipment_id: form.value.equipment_id,
        time_slots: selectedSlots.value
      })
      if (seq === quoteSeq) {
        quote.value = result
        userDiscount.value = result?.discount_rate ?? null
      }
    } catch (error) {
      console.error('获取费用预估失败:', error)
      if (seq === quoteSeq) quoteError.value = error?.message || true
    }
  }, 300)
}

watch(
  () => [form.value.equipment_id, selectedSlots.value.join(',')],
  refreshQuote
)

/**
 * 确认弹窗中的费用说明
 */
function getPriceConfirmText() {
  if (!selectedEquipment.value || isBlankValue(selectedEquipment.value.price)) {
    return '费用：询价（请咨询客服）'
  }
  if (!quote.value || !quote.value.priced) {
    // 报价失败或尚未返回时也明确告知，避免用户以为没有费用
    return '费用：以订单详情为准'
  }
  const discountText = hasDiscount(quote.value.discount_rate)
    ? `（原价 ${formatMoney(quote.value.original_amount)}，${formatDiscount(quote.value.discount_rate)}）`
    : ''
  return `预计金额：${formatMoney(quote.value.calculated_amount)}${discountText}`
}

/**
 * 加载设备列表
 */
async function loadEquipmentList() {
  try {
    equipmentList.value = await getEquipmentList()
  } catch (error) {
    console.error('加载设备列表失败:', error)
    showToast('加载设备列表失败')
  }
}

/**
 * 获取时间段数据（供DateTimeSlotPicker组件调用）
 * @param {string} date - 日期
 */
async function fetchTimeSlots(date) {
  if (!form.value.equipment_id) {
    return []
  }
  
  try {
    const slots = await getEquipmentAvailableSlots(form.value.equipment_id, { date })
    
    // 计算剩余数量（假设每个时间段只能预约1次，根据available判断）
    return slots.map(slot => ({
      ...slot,
      remaining: slot.available ? 1 : 0
    }))
  } catch (error) {
    console.error('加载时间段失败:', error)
    throw error
  }
}

/**
 * 设备改变事件
 */
function onEquipmentChange({ selectedOption }) {
  // 清空之前选择的时间
  dateTimeValue.value = {}
}

/**
 * 查看设备详情
 */
function viewEquipmentDetail() {
  if (form.value.equipment_id != null) {
    router.push(`/equipment/${form.value.equipment_id}`)
  } else {
    showToast('请选择设备')
  }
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
  // 验证设备
  if (!form.value.equipment_id) {
    showToast('请选择设备')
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

  try {
    // 显示确认对话框
    const priceText = getPriceConfirmText()
    const confirmMessage = `确认提交预约吗？\n\n预约信息：\n${formatSlotsForConfirm(dateTimeValue.value)}${priceText ? `\n\n${priceText}` : ''}`
    
    await showDialog({
      title: '确认提交',
      message: confirmMessage,
      confirmButtonText: '确认提交',
      cancelButtonText: '取消',
      messageAlign: 'left'
    })

    // 组装提交数据
    const submitData = {
      equipment_id: form.value.equipment_id,
      time_slots: flattenTimeSlots(dateTimeValue.value),
      remark: form.value.remark
    }

    submitting.value = true
    await createEquipmentOrder(submitData)
    showSuccessToast('提交成功，请等待审核')
    
    // 延迟返回,让用户看到成功提示
    setTimeout(() => {
      router.back()
    }, 1500)
  } catch (error) {
    if (error !== 'cancel') {
      console.error('提交订单失败:', error)
    }
  } finally {
    submitting.value = false
  }
}

/**
 * 组件挂载时加载数据
 */
onMounted(() => {
  loadEquipmentList()
})
</script>

<style lang="less" scoped>
.equipment-page {
  padding-top: @padding-md;

  .equipment-detail-btn {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 5px;
    font-size: @font-size-sm;
    color: var(--text-color-3);
    cursor: pointer;
    margin: @padding-sm @padding-md @padding-sm 0;
    &:hover {
      color: var(--text-color);
    }
  }

  .equipment-info {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: @padding-sm;
    width: 100%;

    span {
      flex: 1;
      font-size: @font-size-sm;
      color: var(--text-color-3);
    }
  }

  .time-picker-section {
    margin: @padding-lg 0;
    padding: @padding-md;
    background-color: var(--bg-color-white);
    border-radius: @border-radius-md;
  }

  .unit-price {
    color: @danger-color;
    font-weight: 600;
  }

  .discount-tag {
    margin-left: @padding-xs;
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
      align-items: center;
      justify-content: space-between;
      line-height: 28px;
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

    .price-tip {
      text-align: right;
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
      cursor: pointer;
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
