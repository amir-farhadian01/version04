/** The English words. Every other language has the same keys; the type check says when one is missing. */
export const en = {
  'nav.main': 'Main', 'nav.home': 'Home', 'nav.explore': 'Explore', 'nav.orders': 'Orders', 'nav.profile': 'Profile', 'nav.business': 'Business',
  'nav.signIn': 'Sign in', 'nav.language': 'Language', 'nav.notifications': 'Notifications', 'nav.notificationsNew': 'Notifications, {count} new', 'nav.account': 'Account: {name}',

  'today.title': 'Today near you', 'today.loading': 'Loading today', 'today.failed': 'Today did not load.', 'today.tryAgain': 'Try again',
  'today.now': 'Now', 'today.measuredAt': 'Measured at {station}', 'today.updated': 'updated {time}', 'today.tonight': 'Tonight', 'today.night': '{day}, night', 'today.weather': 'Weather',
  'today.events': 'Things to do in Toronto', 'today.eventsNote': 'Up to 25 km away. Richmond Hill has no open event list yet.', 'today.free': 'Free',
  'today.showAll': 'Show all {count}', 'today.showFewer': 'Show fewer', 'today.gas': 'Gas', 'today.perLitre': 'a litre, regular',
  'today.gasNote': 'Average in Toronto, week of {date}. The survey does not cover Richmond Hill.', 'today.news': 'Local news',

  'alert.critical': 'Urgent', 'alert.warning': 'Warning', 'alert.info': 'Notice',

  'sky.sunny': 'Sunny', 'sky.clear': 'Clear', 'sky.mixed': 'Sun and cloud', 'sky.mixedNight': 'Partly cloudy', 'sky.cloudy': 'Cloudy', 'sky.drizzle': 'Drizzle', 'sky.rain': 'Rain', 'sky.heavyRain': 'Heavy rain',
  'sky.storm': 'Thunderstorm', 'sky.freezingRain': 'Freezing rain', 'sky.rainSnow': 'Rain and snow', 'sky.snow': 'Snow', 'sky.heavySnow': 'Heavy snow', 'sky.icePellets': 'Ice pellets',
  'sky.fog': 'Fog', 'sky.smoke': 'Haze or smoke', 'sky.windy': 'Windy', 'sky.chance': '{sky} possible',

  'near.title': 'Near you', 'near.food': 'Food', 'near.coffee': 'Coffee', 'near.groceries': 'Groceries', 'near.km': '{km} km',
  'near.fromCentre': 'Nearest to central Richmond Hill', 'near.fromYou': 'Nearest to where you are', 'near.useLocation': 'Use my location',
  'near.noLocation': 'We could not get your location.', 'near.tooFar': 'You are outside Richmond Hill, so these are around its centre.',

  'jobs.title': 'What do you need done?', 'jobs.car': 'Car repair', 'jobs.hair': 'Hair and beauty', 'jobs.plumber': 'Plumber', 'jobs.cleaning': 'Cleaning', 'jobs.garden': 'Garden and snow', 'jobs.other': 'Something else',

  'ask.title': 'Ask', 'ask.note': 'In your own language. The question goes to an AI service of Google, so leave out personal details. The answer comes from this page and can be wrong.', 'ask.label': 'Your question',
  'ask.example': 'What can I do with kids tonight?', 'ask.send': 'Ask', 'ask.sending': 'Asking…', 'ask.failed': 'No answer right now. Try again in a minute.',

  'booking.next': 'Next booking', 'booking.answer': 'Needs your answer', 'booking.running': 'In progress now', 'booking.order': 'Your order',
  'booking.asap': 'As soon as possible', 'booking.thisWeek': 'This week', 'booking.open': 'To be agreed',

  'banner.label': 'Neighbourhood announcement', 'banner.more': 'Learn more',
  'info.label': 'Information and policies', 'info.about': 'About us', 'info.contact': 'Contact us', 'info.terms': 'Terms and conditions', 'info.privacy': 'Privacy',
}
export type Words = Record<keyof typeof en, string>
