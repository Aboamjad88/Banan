-- Keep every existing category value valid. This single ALTER is atomic:
-- no rows, permissions, photo policies or moderation rules are changed.
alter table public.listings
  drop constraint listings_category_check,
  add constraint listings_category_check check (category in (
    'Electronics', 'Furniture', 'Clothes', 'Vehicles', 'Home',
    'Food & Groceries', 'Fish & Seafood', 'Farming & Livestock',
    'Baby & Kids', 'Beauty & Personal Care', 'Sports & Fitness',
    'Tools & Equipment', 'Books & Education', 'Other'
  ));
