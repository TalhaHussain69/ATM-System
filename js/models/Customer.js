/**
 * Customer Model Class
 * Stores customer information, linked accounts, cards, and profile picture.
 */
class Customer {
  constructor({ id, name, fatherName = '', cnic = '', phone = '', email = '', dob = '', address = '', city = 'Lahore', province = 'Punjab', profileImage = '', accountNumbers = [], cardNumbers = [], createdAt }) {
    this.id = id;
    this.name = name;
    this.fatherName = fatherName;
    this.cnic = cnic;
    this.phone = phone;
    this.email = email;
    this.dob = dob;
    this.address = address;
    this.city = city;
    this.province = province;
    this.profileImage = profileImage;
    this.accountNumbers = accountNumbers;
    this.cardNumbers = cardNumbers;
    this.createdAt = createdAt || new Date().toISOString();
  }

  getInitials() {
    if (!this.name) return 'NB';
    const parts = this.name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      fatherName: this.fatherName,
      cnic: this.cnic,
      phone: this.phone,
      email: this.email,
      dob: this.dob,
      address: this.address,
      city: this.city,
      province: this.province,
      profileImage: this.profileImage,
      accountNumbers: this.accountNumbers,
      cardNumbers: this.cardNumbers,
      createdAt: this.createdAt
    };
  }
}
