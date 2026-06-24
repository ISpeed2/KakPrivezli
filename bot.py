"""
КАК ВЫ ЭТО ПРИВЕЗЛИ? — Telegram-бот (повтор @KakPrivezli_Bot)
aiogram 3.x

Логика:
  /start  -> онбординг (город -> клиент? -> промокод) -> главное меню
  Главное меню (reply-клавиатура):
      🧀 О компании      -> фото + текст
      🖥 Сделать заказ   -> кнопка, открывающая мини-апку (Web App)
      📝 Оставить отзыв  -> приём отзыва
  Заказ из мини-апки прилетает через web_app_data -> пересылается админу.
"""

import asyncio
import json
import logging

from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import (
    CallbackQuery,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    Message,
    MenuButtonWebApp,
    ReplyKeyboardMarkup,
    WebAppInfo,
)

import config

logging.basicConfig(level=logging.INFO)

bot = Bot(
    token=config.BOT_TOKEN,
    default=DefaultBotProperties(parse_mode=ParseMode.HTML),
)
dp = Dispatcher()


# ---------------------------------------------------------------- состояния
class Onboarding(StatesGroup):
    city = State()
    client = State()


class Feedback(StatesGroup):
    waiting = State()


# ---------------------------------------------------------------- тексты
ABOUT_TEXT = (
    "<b>«Как вы это привезли?»</b> — это:\n\n"
    "Самые лучшие деликатесы с их исторической родины.\n\n"
    "Где самый лучший пармезан? В Италии!\n\n"
    "Где лучшие сыры?\nВ Европе!\n\n"
    "Где лучший хамон?\nВ Испании!\n\n"
    "Где лучшая икра?\nНа Дальнем Востоке!\n\n"
    "Как это всё привезти?\nМы знаем!\n\n"
    "Мы привозим лучшие деликатесы из разных уголков мира, и вы можете "
    "купить их с доставкой до вашего дома.\n\n"
    "За 2023 год мы поучаствовали в 78 мероприятиях в Москве, "
    "Санкт-Петербурге, Краснодаре, Ставрополе, Тюмени, Екатеринбурге "
    "и других городах.\n\n"
    "Открыли магазин-кафе в самом центре СПб.\n\n"
    "Доставляем самые вкусные деликатесы со всего мира, прямо до вашей квартиры."
)

PROMO_TEXT = (
    "Кстати, на первый заказ через бот действует промокод "
    "<b>КОНТРАБАНДА1</b>, который даёт скидку 5%. Действует на всё, кроме наборов.\n\n"
    "Просто введите его в комментариях при оформлении заказа через бота "
    "в разделе наш каталог 😎"
)


# ---------------------------------------------------------------- клавиатуры
def main_menu_kb() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text="🧀 О компании"), KeyboardButton(text="🖥 Сделать заказ")],
            [KeyboardButton(text="📝 Оставить отзыв")],
        ],
        resize_keyboard=True,
    )


def city_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="Санкт-Петербург", callback_data="city:Санкт-Петербург")],
            [InlineKeyboardButton(text="Москва", callback_data="city:Москва")],
            [InlineKeyboardButton(text="Другой город", callback_data="city:other")],
        ]
    )


def client_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="Уже являюсь клиентом", callback_data="client:yes")],
            [InlineKeyboardButton(text="Планирую первый заказ", callback_data="client:no")],
        ]
    )


def catalog_kb() -> ReplyKeyboardMarkup:
    """Web App открываем из reply-кнопки — так заказ может вернуться через sendData."""
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text="🛍 Открыть каталог", web_app=WebAppInfo(url=config.WEBAPP_URL))],
            [KeyboardButton(text="⬅️ Назад в меню")],
        ],
        resize_keyboard=True,
    )


# ---------------------------------------------------------------- /start
@dp.message(CommandStart())
async def cmd_start(message: Message, state: FSMContext):
    await state.clear()
    await message.answer(
        "😎 Приветствуем вас в нашем боте! Перед тем, как открыть главное меню, "
        "ответьте пожалуйста на несколько вопросов!"
    )
    await message.answer("Из какого вы города?", reply_markup=city_kb())
    await state.set_state(Onboarding.city)


@dp.callback_query(Onboarding.city, F.data.startswith("city:"))
async def got_city(cb: CallbackQuery, state: FSMContext):
    value = cb.data.split(":", 1)[1]
    if value == "other":
        await cb.message.answer("Напишите ваш город одним сообщением 👇")
        await cb.answer()
        return
    await _save_city(cb.message, state, value)
    await cb.answer()


@dp.message(Onboarding.city)
async def got_city_text(message: Message, state: FSMContext):
    await _save_city(message, state, message.text.strip())


async def _save_city(message: Message, state: FSMContext, city: str):
    await state.update_data(city=city)
    await message.answer(
        "Спасибо за ответ! И второй вопрос: вы уже являетесь нашим клиентом "
        "или только планируете сделать первый заказ? 😎",
        reply_markup=client_kb(),
    )
    await state.set_state(Onboarding.client)


@dp.callback_query(Onboarding.client, F.data.startswith("client:"))
async def got_client(cb: CallbackQuery, state: FSMContext):
    await state.update_data(client=cb.data.split(":", 1)[1])
    await cb.message.answer(PROMO_TEXT)
    await cb.message.answer(
        "⬇️ Главное меню открыто. Вы можете оформить заказ по кнопке ниже.",
        reply_markup=main_menu_kb(),
    )
    await cb.message.answer("Ниже у вас открылось главное меню бота 👇")
    await state.clear()
    await cb.answer()


# ---------------------------------------------------------------- меню
@dp.message(F.text == "🧀 О компании")
async def about(message: Message):
    # Если положишь логотип рядом с ботом, можно слать фото:
    # from aiogram.types import FSInputFile
    # await message.answer_photo(FSInputFile("logo.jpg"), caption=ABOUT_TEXT)
    await message.answer(ABOUT_TEXT)


@dp.message(F.text == "🖥 Сделать заказ")
async def make_order(message: Message):
    await message.answer(
        "По кнопке ниже вы можете перейти в наш каталог и оформить заказ 👇",
        reply_markup=catalog_kb(),
    )


@dp.message(F.text == "⬅️ Назад в меню")
async def back_to_menu(message: Message):
    await message.answer("Главное меню 👇", reply_markup=main_menu_kb())


@dp.message(F.text == "📝 Оставить отзыв")
async def feedback_start(message: Message, state: FSMContext):
    await message.answer("Напишите ваш отзыв одним сообщением — мы обязательно его прочитаем 🙌")
    await state.set_state(Feedback.waiting)


@dp.message(Feedback.waiting)
async def feedback_got(message: Message, state: FSMContext):
    if config.ADMIN_ID:
        u = message.from_user
        await bot.send_message(
            config.ADMIN_ID,
            f"📝 <b>Новый отзыв</b>\nОт: {u.full_name} (@{u.username}, id {u.id})\n\n{message.text}",
        )
    await message.answer("Спасибо за отзыв! 🤍", reply_markup=main_menu_kb())
    await state.clear()


# ---------------------------------------------------------------- заказ из Web App
@dp.message(F.web_app_data)
async def web_app_order(message: Message):
    logging.info("✅ ПОЛУЧЕН ЗАКАЗ ИЗ МИНИ-АПКИ от %s", message.from_user.id)
    try:
        order = json.loads(message.web_app_data.data)
    except Exception:
        await message.answer("Не удалось прочитать заказ, попробуйте ещё раз.")
        return

    items = order.get("items", [])
    lines = [f"• {i['name']} × {i['qty']} = {i['price'] * i['qty']} ₽" for i in items]
    buyer = order.get("buyer", {})

    summary = (
        "✅ <b>Заказ оформлен!</b>\n\n"
        + "\n".join(lines)
        + f"\n\n<b>Итого: {order.get('total', 0)} ₽</b>"
    )
    if order.get("promo"):
        summary += f"\nПромокод: {order['promo']}"
    await message.answer(summary, reply_markup=main_menu_kb())

    if config.ADMIN_ID:
        admin_text = (
            "🛒 <b>НОВЫЙ ЗАКАЗ</b>\n\n"
            + "\n".join(lines)
            + f"\n\n<b>Итого: {order.get('total', 0)} ₽</b>\n"
            + (f"Промокод: {order.get('promo')}\n" if order.get("promo") else "")
            + "\n<b>Покупатель:</b>\n"
            + f"Имя: {buyer.get('name', '—')}\n"
            + f"Телефон: {buyer.get('phone', '—')}\n"
            + f"Адрес: {buyer.get('address', '—')}\n"
            + f"Комментарий: {buyer.get('comment', '—')}\n"
            + f"\nTG: {message.from_user.full_name} (@{message.from_user.username}, id {message.from_user.id})"
        )
        await bot.send_message(config.ADMIN_ID, admin_text)


# ---------------------------------------------------------------- запуск
async def main():
    # Кнопка-меню слева от поля ввода тоже открывает каталог
    try:
        await bot.set_chat_menu_button(
            menu_button=MenuButtonWebApp(text="Каталог", web_app=WebAppInfo(url=config.WEBAPP_URL))
        )
    except Exception as e:
        logging.warning("Не удалось установить menu button: %s", e)

    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
