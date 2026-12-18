import React from 'react';
import { CATEGORIES } from '../../data/mockData';
import personalCareIcon from '../../assets/category_icons/personal_care.jpg';
import beautyIcon from '../../assets/category_icons/beauty.jpg';
import foodIcon from '../../assets/category_icons/food.jpg';
import homeIcon from '../../assets/category_icons/home.jpg';
import healthIcon from '../../assets/category_icons/health.jpg';
import hemohimIcon from '../../assets/category_icons/hemohim.jpg';
import etcIcon from '../../assets/category_icons/etc.jpg';
import allProductsIcon from '../../assets/category_icons/all_products.jpg';
import './CategoryBar.css';

const CATEGORY_ICON_MAP = {
  personal_care: personalCareIcon,
  beauty: beautyIcon,
  food: foodIcon,
  home: homeIcon,
  health: healthIcon,
  hemohim: hemohimIcon,
  others: etcIcon,
  etc: etcIcon,
  all_products: allProductsIcon
};

export default function CategoryBar({ onSelectCategory }) {
  return (
    <section className="category-bar-section">
      <div className="container">
        <div className="category-items-grid">
          {CATEGORIES.map((cat) => {
            const iconSrc = CATEGORY_ICON_MAP[cat.id] || cat.icon;

            return (
              <div
                key={cat.id}
                className="category-item-card"
                onClick={() => onSelectCategory && onSelectCategory(cat.id)}
              >
                <div className="category-icon-wrapper">
                  {cat.id === 'hemohim' ? (
                    <div className="category-hemohim-glass-tile" aria-label={cat.name}>
                      <svg
                        viewBox="0 0 120 90"
                        className="category-hemohim-wordmark"
                        role="img"
                        aria-hidden="true"
                      >
                        <text
                          x="60"
                          y="42"
                          textAnchor="middle"
                          fill="#e54835"
                          fontFamily="'Nunito', 'Quicksand', 'Poppins', 'Arial Rounded MT Bold', sans-serif"
                          fontWeight="900"
                          fontSize="30"
                          letterSpacing="0.5"
                        >
                          HЄMO
                        </text>
                        <text
                          x="60"
                          y="73"
                          textAnchor="middle"
                          fill="#e54835"
                          fontFamily="'Montserrat', 'Poppins', 'Inter', sans-serif"
                          fontWeight="900"
                          fontSize="29"
                          letterSpacing="1"
                        >
                          HIM
                        </text>
                      </svg>
                    </div>
                  ) : (
                    <img
                      src={iconSrc}
                      alt={cat.name}
                      data-cat={cat.id}
                      className="category-svg-icon"
                    />
                  )}
                </div>
                <span className="category-name-text">{cat.name}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
